import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/apiAuth";
import { resolveFbPageToken } from "@/lib/facebookServer";
import {
  GRAPH_VERSION,
  assertSafePublicHttpsUrl,
  isValidExternalId,
  sanitizeApiError,
} from "@/lib/security";

export const maxDuration = 300;

const MAX_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB safety cap
const ALLOWED_VIDEO_MIMES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-m4v",
]);
const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function parseScheduleUnix(scheduledAt: string | null): number | null {
  if (!scheduledAt) return null;
  const ms = Date.parse(scheduledAt);
  if (Number.isNaN(ms)) return null;
  const now = Date.now();
  // Meta Graph API requires scheduled_publish_time between 10 minutes and 30 days in the future
  const minFuture = now + 11 * 60 * 1000;
  const maxFuture = now + 29 * 24 * 60 * 60 * 1000;
  if (ms >= minFuture && ms <= maxFuture) {
    return Math.floor(ms / 1000);
  }
  return null;
}

interface GraphApiResponse {
  id?: string;
  post_id?: string;
  video_id?: string;
  upload_url?: string;
  error?: { message?: string };
}

async function graphPostForm(
  url: string,
  form: FormData,
  accessToken: string
): Promise<GraphApiResponse> {
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
    signal: AbortSignal.timeout(240000),
  });
  const data = (await res.json()) as GraphApiResponse;
  if (!res.ok || data?.error) {
    throw new Error(data?.error?.message || `Meta Graph API rejected request (${res.status})`);
  }
  return data;
}

async function graphPostJson(
  url: string,
  payload: Record<string, unknown>,
  accessToken: string
): Promise<GraphApiResponse> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60000),
  });
  const data = (await res.json()) as GraphApiResponse;
  if (!res.ok || data?.error) {
    throw new Error(data?.error?.message || `Meta Graph API rejected request (${res.status})`);
  }
  return data;
}

export async function POST(req: Request) {
  const auth = await requireApiActor();
  if (!auth.ok) return auth.response;

  try {
    const contentType = req.headers.get("content-type") || "";

    let rawPageId = "";
    let legacyToken = "";
    let postType = "reel";
    let caption = "";
    let title = "";
    let mediaUrl = "";
    let scheduledAt: string | null = null;
    let publishNow = true;
    let file: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      rawPageId = String(formData.get("pageId") || "");
      legacyToken = String(formData.get("pageAccessToken") || "");
      postType = String(formData.get("postType") || "reel");
      caption = String(formData.get("caption") || "");
      title = String(formData.get("title") || "");
      mediaUrl = String(formData.get("mediaUrl") || "");
      scheduledAt = formData.get("scheduledAt") ? String(formData.get("scheduledAt")) : null;
      publishNow = String(formData.get("publishNow") ?? "true") !== "false";
      const uploaded = formData.get("file");
      if (uploaded instanceof File && uploaded.size > 0) {
        file = uploaded;
      }
    } else {
      const body = await req.json();
      rawPageId = String(body?.pageId || "");
      legacyToken = String(body?.pageAccessToken || "");
      postType = String(body?.postType || "reel");
      caption = String(body?.caption || "");
      title = String(body?.title || "");
      mediaUrl = String(body?.mediaUrl || "");
      scheduledAt = body?.scheduledAt ? String(body.scheduledAt) : null;
      publishNow = body?.publishNow !== false;
    }

    if (!isValidExternalId(rawPageId)) {
      return NextResponse.json({ error: "Invalid Facebook Page ID." }, { status: 400 });
    }

    if (!["reel", "video", "photo", "text"].includes(postType)) {
      return NextResponse.json({ error: "Unsupported postType." }, { status: 400 });
    }

    const resolved = await resolveFbPageToken(rawPageId, auth.actor);
    const pageId = resolved?.pageId || rawPageId.trim();
    const pageAccessToken = resolved?.accessToken || legacyToken.trim();

    if (!pageAccessToken || pageAccessToken === "[sealed]") {
      return NextResponse.json(
        {
          error:
            "Facebook Page session not found. Please reconnect your Facebook Page in Page Manager.",
        },
        { status: 401 }
      );
    }

    if (file) {
      if (file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "File exceeds maximum 250 MB upload limit." },
          { status: 413 }
        );
      }
      const baseMime = (file.type || "").split(";")[0].toLowerCase();
      if (postType === "photo") {
        if (baseMime && !ALLOWED_IMAGE_MIMES.has(baseMime)) {
          return NextResponse.json(
            { error: `Unsupported image type: ${baseMime}. Use JPG, PNG, or WEBP.` },
            { status: 400 }
          );
        }
      } else if (postType === "reel" || postType === "video") {
        if (baseMime && !ALLOWED_VIDEO_MIMES.has(baseMime)) {
          return NextResponse.json(
            { error: `Unsupported video type: ${baseMime}. Use MP4, WebM, or MOV.` },
            { status: 400 }
          );
        }
      }
    }

    let safeMediaUrl = "";
    if (!file && mediaUrl.trim()) {
      const parsed = await assertSafePublicHttpsUrl(mediaUrl);
      safeMediaUrl = parsed.toString();
    }

    const scheduledUnix = publishNow ? null : parseScheduleUnix(scheduledAt);

    // 1. FACEBOOK REEL (Meta 3-step Reels Publishing API with rupload.facebook.com)
    if (postType === "reel") {
      if (!file && !safeMediaUrl) {
        return NextResponse.json(
          { error: "A video file or public HTTPS video URL is required for Reels." },
          { status: 400 }
        );
      }

      // Phase 1: Start Reel upload session
      const startData = await graphPostJson(
        `https://graph.facebook.com/${GRAPH_VERSION}/${pageId}/video_reels`,
        { upload_phase: "start" },
        pageAccessToken
      );

      const videoId = startData.video_id as string;
      const uploadUrl = startData.upload_url as string;
      if (!videoId || !uploadUrl) {
        throw new Error("Meta Reels API did not return an upload session.");
      }

      // Phase 2: Binary upload directly to rupload.facebook.com (or file_url)
      if (file) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const upRes = await fetch(uploadUrl, {
          method: "POST",
          headers: {
            Authorization: `OAuth ${pageAccessToken}`,
            offset: "0",
            file_size: String(buffer.byteLength),
            "Content-Type": "application/octet-stream",
          },
          body: buffer,
          signal: AbortSignal.timeout(240000),
        });
        const upData = (await upRes.json()) as { success?: boolean; debug_info?: { message?: string } };
        if (!upRes.ok || upData?.success === false) {
          throw new Error(upData?.debug_info?.message || `Reel binary upload failed (${upRes.status})`);
        }
      } else {
        const upRes = await fetch(uploadUrl, {
          method: "POST",
          headers: {
            Authorization: `OAuth ${pageAccessToken}`,
            file_url: safeMediaUrl,
          },
          signal: AbortSignal.timeout(120000),
        });
        const upData = (await upRes.json()) as { success?: boolean; debug_info?: { message?: string } };
        if (!upRes.ok || upData?.success === false) {
          throw new Error(upData?.debug_info?.message || `Reel URL upload failed (${upRes.status})`);
        }
      }

      // Phase 3: Finish & Publish / Schedule Reel
      const finishPayload: Record<string, unknown> = {
        video_id: videoId,
        upload_phase: "finish",
        video_state: scheduledUnix ? "SCHEDULED" : "PUBLISHED",
        description: caption,
      };
      if (title.trim()) finishPayload.title = title.trim();
      if (scheduledUnix) finishPayload.scheduled_publish_time = scheduledUnix;

      await graphPostJson(
        `https://graph.facebook.com/${GRAPH_VERSION}/${pageId}/video_reels`,
        finishPayload,
        pageAccessToken
      );

      return NextResponse.json({
        success: true,
        postId: videoId,
        postType,
        pageId,
        permalinkUrl: `https://www.facebook.com/reel/${videoId}`,
        message: scheduledUnix
          ? "Facebook Reel uploaded and scheduled on Meta!"
          : "Facebook Reel published successfully!",
      });
    }

    // 2. STANDARD VIDEO
    if (postType === "video") {
      if (!file && !safeMediaUrl) {
        return NextResponse.json(
          { error: "A video file or public HTTPS video URL is required." },
          { status: 400 }
        );
      }

      if (file) {
        const form = new FormData();
        form.append("source", file, file.name || "video.mp4");
        if (caption.trim()) form.append("description", caption.trim());
        if (title.trim()) form.append("title", title.trim());
        if (scheduledUnix) {
          form.append("published", "false");
          form.append("scheduled_publish_time", String(scheduledUnix));
        }

        const data = await graphPostForm(
          `https://graph-video.facebook.com/${GRAPH_VERSION}/${pageId}/videos`,
          form,
          pageAccessToken
        );

        return NextResponse.json({
          success: true,
          postId: data.id,
          postType,
          pageId,
          permalinkUrl: `https://www.facebook.com/${pageId}/videos/${data.id}`,
          message: scheduledUnix
            ? "Video uploaded and scheduled on Facebook!"
            : "Video published to Facebook successfully!",
        });
      } else {
        const payload: Record<string, unknown> = {
          file_url: safeMediaUrl,
          description: caption,
        };
        if (title.trim()) payload.title = title.trim();
        if (scheduledUnix) {
          payload.published = false;
          payload.scheduled_publish_time = scheduledUnix;
        }
        const data = await graphPostJson(
          `https://graph.facebook.com/${GRAPH_VERSION}/${pageId}/videos`,
          payload,
          pageAccessToken
        );
        return NextResponse.json({
          success: true,
          postId: data.id,
          postType,
          pageId,
          permalinkUrl: `https://www.facebook.com/${pageId}/videos/${data.id}`,
          message: "Video published to Facebook successfully!",
        });
      }
    }

    // 3. PHOTO POST
    if (postType === "photo") {
      if (!file && !safeMediaUrl) {
        return NextResponse.json(
          { error: "An image file or public HTTPS image URL is required." },
          { status: 400 }
        );
      }

      if (file) {
        const form = new FormData();
        form.append("source", file, file.name || "photo.jpg");
        if (caption.trim()) form.append("caption", caption.trim());
        if (scheduledUnix) {
          form.append("published", "false");
          form.append("scheduled_publish_time", String(scheduledUnix));
        }
        const data = await graphPostForm(
          `https://graph.facebook.com/${GRAPH_VERSION}/${pageId}/photos`,
          form,
          pageAccessToken
        );
        return NextResponse.json({
          success: true,
          postId: data.post_id || data.id,
          postType,
          pageId,
          permalinkUrl: `https://www.facebook.com/${data.post_id || data.id}`,
          message: "Photo published to Facebook successfully!",
        });
      } else {
        const payload: Record<string, unknown> = {
          url: safeMediaUrl,
          caption,
        };
        if (scheduledUnix) {
          payload.published = false;
          payload.scheduled_publish_time = scheduledUnix;
        }
        const data = await graphPostJson(
          `https://graph.facebook.com/${GRAPH_VERSION}/${pageId}/photos`,
          payload,
          pageAccessToken
        );
        return NextResponse.json({
          success: true,
          postId: data.post_id || data.id,
          postType,
          pageId,
          permalinkUrl: `https://www.facebook.com/${data.post_id || data.id}`,
          message: "Photo published to Facebook successfully!",
        });
      }
    }

    // 4. TEXT POST
    if (!caption.trim()) {
      return NextResponse.json({ error: "Post caption cannot be empty." }, { status: 400 });
    }
    const textPayload: Record<string, unknown> = { message: caption.trim() };
    if (safeMediaUrl) textPayload.link = safeMediaUrl;
    if (scheduledUnix) {
      textPayload.published = false;
      textPayload.scheduled_publish_time = scheduledUnix;
    }

    const data = await graphPostJson(
      `https://graph.facebook.com/${GRAPH_VERSION}/${pageId}/feed`,
      textPayload,
      pageAccessToken
    );

    return NextResponse.json({
      success: true,
      postId: data.id,
      postType,
      pageId,
      permalinkUrl: `https://www.facebook.com/${data.id}`,
      message: "Published to Facebook successfully!",
    });
  } catch (err) {
    return NextResponse.json(
      { error: sanitizeApiError(err, "Failed to publish to Facebook.") },
      { status: 400 }
    );
  }
}
