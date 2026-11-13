import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { pageId, pageAccessToken, postType, mediaUrl, caption, title } = body;

    if (!pageId || !pageAccessToken) {
      return NextResponse.json(
        { error: "Missing required Facebook Page credentials." },
        { status: 400 }
      );
    }

    // Call Meta Graph API v19.0
    const endpoint =
      postType === "reel" || postType === "video"
        ? `https://graph.facebook.com/v19.0/${pageId}/videos`
        : `https://graph.facebook.com/v19.0/${pageId}/feed`;

    const payload: any = {
      access_token: pageAccessToken,
    };

    if (postType === "reel" || postType === "video") {
      payload.description = caption;
      if (title) payload.title = title;
      if (mediaUrl) payload.file_url = mediaUrl;
    } else {
      payload.message = caption;
      if (mediaUrl) payload.link = mediaUrl;
    }

    // Attempt Graph API post
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (data.error) {
      return NextResponse.json(
        { error: data.error.message || "Meta Graph API rejected request", details: data.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      postId: data.id,
      postType,
      pageId,
      message: "Published to Facebook successfully!",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
