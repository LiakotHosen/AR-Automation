import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/apiAuth";
import {
  assertSafePublicHttpsUrl,
  isValidExternalId,
  sanitizeApiError,
} from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabaseServer";
import {
  attachYtCookieTokens,
  ensureFreshYtToken,
  readYtCookieTokens,
  resolveYtChannelToken,
} from "@/lib/youtubeServer";

export const maxDuration = 300;

const MAX_VIDEO_BYTES = 250 * 1024 * 1024; // 250 MB safety cap
const ALLOWED_VIDEO_MIMES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-m4v",
  "video/x-matroska",
]);

export async function POST(req: Request) {
  const auth = await requireApiActor();
  if (!auth.ok) return auth.response;

  try {
    const contentType = req.headers.get("content-type") || "";
    let channelId = "";
    let title = "";
    let description = "";
    let tags: string[] = [];
    let visibility: "public" | "unlisted" | "private" = "public";
    let madeForKids = false;
    let publishAt: string | null = null;
    let mediaUrl = "";
    let file: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      channelId = String(formData.get("channelId") || "");
      title = String(formData.get("title") || "");
      description = String(formData.get("description") || "");
      const rawTags = String(formData.get("tags") || "");
      tags = rawTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 30);
      const vis = String(formData.get("visibility") || "public");
      if (vis === "public" || vis === "unlisted" || vis === "private") {
        visibility = vis;
      }
      madeForKids = String(formData.get("madeForKids") || "false") === "true";
      publishAt = formData.get("publishAt") ? String(formData.get("publishAt")) : null;
      mediaUrl = String(formData.get("mediaUrl") || "");
      const uploaded = formData.get("file");
      if (uploaded instanceof File && uploaded.size > 0) {
        file = uploaded;
      }
    } else {
      const body = await req.json();
      channelId = String(body?.channelId || "");
      title = String(body?.title || "");
      description = String(body?.description || "");
      tags = Array.isArray(body?.tags)
        ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 30)
        : [];
      if (
        body?.visibility === "public" ||
        body?.visibility === "unlisted" ||
        body?.visibility === "private"
      ) {
        visibility = body.visibility;
      }
      madeForKids = Boolean(body?.madeForKids);
      publishAt = body?.publishAt ? String(body.publishAt) : null;
      mediaUrl = String(body?.mediaUrl || "");
    }

    if (!isValidExternalId(channelId)) {
      return NextResponse.json({ error: "Invalid YouTube channelId." }, { status: 400 });
    }
    if (!title.trim()) {
      return NextResponse.json({ error: "Video title is required." }, { status: 400 });
    }

    const channel = await resolveYtChannelToken(channelId, auth.actor);
    if (!channel) {
      return NextResponse.json(
        { error: "Connected YouTube channel session not found. Please reconnect your channel." },
        { status: 401 }
      );
    }

    // Obtain video buffer either from direct File upload or SSRF-checked HTTPS URL
    let videoBuffer: Buffer;
    let videoMime = "video/mp4";

    if (file) {
      if (file.size > MAX_VIDEO_BYTES) {
        return NextResponse.json(
          { error: "Video exceeds maximum 250 MB upload limit." },
          { status: 413 }
        );
      }
      const cleanMime = (file.type || "video/mp4").split(";")[0].toLowerCase();
      if (cleanMime && !ALLOWED_VIDEO_MIMES.has(cleanMime)) {
        return NextResponse.json(
          { error: `Unsupported video MIME type: ${cleanMime}` },
          { status: 400 }
        );
      }
      videoMime = cleanMime || "video/mp4";
      videoBuffer = Buffer.from(await file.arrayBuffer());
    } else if (mediaUrl.trim()) {
      const safeUrl = await assertSafePublicHttpsUrl(mediaUrl);
      const remoteRes = await fetch(safeUrl.toString(), {
        signal: AbortSignal.timeout(120000),
      });
      if (!remoteRes.ok) {
        return NextResponse.json(
          { error: `Could not fetch remote video (${remoteRes.status}).` },
          { status: 400 }
        );
      }
      const contentLen = Number(remoteRes.headers.get("content-length") || 0);
      if (contentLen > MAX_VIDEO_BYTES) {
        return NextResponse.json(
          { error: "Remote video exceeds maximum 250 MB upload limit." },
          { status: 413 }
        );
      }
      const arr = await remoteRes.arrayBuffer();
      if (arr.byteLength > MAX_VIDEO_BYTES) {
        return NextResponse.json(
          { error: "Remote video exceeds maximum 250 MB upload limit." },
          { status: 413 }
        );
      }
      videoMime = (remoteRes.headers.get("content-type") || "video/mp4").split(";")[0];
      videoBuffer = Buffer.from(arr);
    } else {
      return NextResponse.json(
        { error: "Please attach a video file or provide a public HTTPS video URL." },
        { status: 400 }
      );
    }

    // Ensure fresh OAuth access token
    const { accessToken, updatedChannel, refreshed } = await ensureFreshYtToken(
      channel,
      auth.actor
    );

    // YouTube requires privacyStatus = "private" when scheduling publishAt
    let validPublishAt: string | undefined;
    let effectivePrivacy = visibility;
    if (publishAt) {
      const ms = Date.parse(publishAt);
      if (!Number.isNaN(ms) && ms > Date.now() + 5 * 60 * 1000) {
        validPublishAt = new Date(ms).toISOString();
        effectivePrivacy = "private";
      }
    }

    const metadata = {
      snippet: {
        title: title.trim().slice(0, 100),
        description: description.trim().slice(0, 5000),
        tags,
        categoryId: "22",
      },
      status: {
        privacyStatus: effectivePrivacy,
        selfDeclaredMadeForKids: madeForKids,
        ...(validPublishAt ? { publishAt: validPublishAt } : {}),
      },
    };

    // Step 1: Initiate YouTube Resumable Upload Session
    const initRes = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Length": String(videoBuffer.byteLength),
          "X-Upload-Content-Type": videoMime,
        },
        body: JSON.stringify(metadata),
        signal: AbortSignal.timeout(30000),
      }
    );

    if (!initRes.ok) {
      const errJson = (await initRes.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      throw new Error(
        errJson?.error?.message || `YouTube upload init failed (${initRes.status})`
      );
    }

    const uploadSessionUrl = initRes.headers.get("location");
    if (!uploadSessionUrl) {
      throw new Error("YouTube API did not return a resumable upload URL.");
    }

    // Step 2: Upload the video binary to Google's resumable session URI
    const uploadRes = await fetch(uploadSessionUrl, {
      method: "PUT",
      headers: {
        "Content-Type": videoMime,
        "Content-Length": String(videoBuffer.byteLength),
      },
      body: new Uint8Array(videoBuffer),
      signal: AbortSignal.timeout(240000),
    });

    const uploadData = (await uploadRes.json().catch(() => ({}))) as {
      id?: string;
      error?: { message?: string };
    };

    if (!uploadRes.ok || !uploadData.id) {
      throw new Error(
        uploadData?.error?.message || `YouTube binary upload failed (${uploadRes.status})`
      );
    }

    // Track quota usage (+1600 units per videos.insert)
    const newQuota = (updatedChannel.daily_quota_used || 0) + 1600;
    const cookieList = await readYtCookieTokens();
    const nextList = cookieList.map((c) =>
      c.channel_id === updatedChannel.channel_id
        ? { ...updatedChannel, daily_quota_used: newQuota }
        : c
    );

    if (auth.actor.mode === "supabase" && auth.actor.userId) {
      const admin = createSupabaseAdminClient();
      if (admin) {
        await admin
          .from("yt_channels")
          .update({ daily_quota_used: newQuota })
          .eq("user_id", auth.actor.userId)
          .eq("channel_id", updatedChannel.channel_id);
      }
    }

    const res = NextResponse.json({
      success: true,
      videoId: uploadData.id,
      watchUrl: `https://www.youtube.com/watch?v=${uploadData.id}`,
      title: metadata.snippet.title,
      status: effectivePrivacy,
      dailyQuotaUsed: newQuota,
      message: validPublishAt
        ? "Video uploaded to YouTube and scheduled for publish!"
        : "Video uploaded to YouTube successfully!",
    });

    if (refreshed || cookieList.length > 0) {
      attachYtCookieTokens(res, nextList);
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: sanitizeApiError(err, "Failed to upload video to YouTube.") },
      { status: 400 }
    );
  }
}
