import { NextResponse } from "next/server";

function extractYoutubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|[?&]v=|\/(?:live|shorts|embed)\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export async function POST(req: Request) {
  try {
    const { url } = await req.json();
    const rawUrl = typeof url === "string" ? url.trim() : "";

    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      return NextResponse.json({ error: "Paste a full http(s) video link" }, { status: 400 });
    }

    // 1. Direct media file link (mp4, webm, mov, m3u8)
    if (/\.(mp4|webm|mov|m3u8)(\?.*)?$/i.test(rawUrl)) {
      const fileName = rawUrl.split("/").pop()?.split("?")[0] || "Direct Video";
      return NextResponse.json({
        success: true,
        title: fileName.replace(/\.[^.]+$/, ""),
        streamUrl: rawUrl,
        direct: true,
      });
    }

    // 2. YouTube link metadata resolution
    const ytId = extractYoutubeId(rawUrl);
    if (ytId) {
      let title = "YouTube Video";
      let thumbnail = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
      try {
        const oembed = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(
            `https://www.youtube.com/watch?v=${ytId}`
          )}&format=json`,
          { cache: "no-store" }
        );
        if (oembed.ok) {
          const data = await oembed.json();
          if (data?.title) title = String(data.title);
          if (data?.thumbnail_url) thumbnail = String(data.thumbnail_url);
        }
      } catch {
        // Ignore oEmbed failure
      }

      return NextResponse.json({
        success: true,
        platform: "youtube",
        videoId: ytId,
        title,
        thumbnail,
        streamUrl: null,
        requiresLocalFileForRender: true,
        message:
          "YouTube AI story clips are ready. Upload the MP4 file (or choose from Media Library) to render & export clips with live VoiceFX.",
      });
    }

    // 3. Facebook / TikTok / Instagram links
    return NextResponse.json({
      success: false,
      platform: rawUrl.includes("tiktok.com")
        ? "tiktok"
        : rawUrl.includes("facebook.com") || rawUrl.includes("fb.watch")
          ? "facebook"
          : "other",
      streamUrl: null,
      requiresLocalFileForRender: true,
      error:
        "Direct social stream extraction requires a local video upload or Media Library file in browser mode.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Video resolution failed" },
      { status: 500 }
    );
  }
}
