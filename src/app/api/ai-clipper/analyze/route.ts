import { NextResponse } from "next/server";

interface CaptionLine {
  t: number;
  text: string;
}

interface RawClip {
  start: number;
  end: number;
  title: string;
  score: number;
  reason: string;
  captions?: CaptionLine[];
}

function extractYoutubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|[?&]v=|\/(?:live|shorts|embed)\/)([\w-]{11})/);
  return m ? m[1] : null;
}

async function fetchYoutubeContext(youtubeUrl: string): Promise<{
  title: string;
  duration: number;
  isLive: boolean;
  transcript: CaptionLine[];
}> {
  const videoId = extractYoutubeId(youtubeUrl);
  let title = "YouTube Video";
  let duration = 0;
  let isLive = false;
  let transcript: CaptionLine[] = [];

  if (!videoId) {
    return { title, duration, isLive, transcript };
  }

  // 1. Fetch oEmbed title
  try {
    const oembed = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
      { cache: "no-store" }
    );
    if (oembed.ok) {
      const data = await oembed.json();
      if (data?.title) title = String(data.title);
    }
  } catch {
    // Non-fatal
  }

  // 2. Fetch watch page to inspect duration & public captionTracks
  try {
    const pageRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      cache: "no-store",
    });

    if (pageRes.ok) {
      const html = await pageRes.text();
      const durMatch = html.match(/"approxDurationMs":"(\d+)"/);
      if (durMatch) {
        duration = Math.round(Number(durMatch[1]) / 1000);
      }
      isLive = /"isLiveContent":true/.test(html) && /"isLive":true/.test(html);

      const tracksMatch = html.match(/"captionTracks":(\[[^\]]+\])/);
      if (tracksMatch) {
        try {
          const tracks = JSON.parse(tracksMatch[1]) as Array<{
            baseUrl?: string;
            languageCode?: string;
          }>;
          const preferred =
            tracks.find((t) => t.languageCode?.startsWith("en")) || tracks[0];
          if (preferred?.baseUrl) {
            const capRes = await fetch(`${preferred.baseUrl}&fmt=json3`, {
              cache: "no-store",
            });
            if (capRes.ok) {
              const capJson = await capRes.json();
              interface CaptionEvent {
                tStartMs?: number;
                segs?: Array<{ utf8?: string }>;
              }
              const events: CaptionEvent[] = Array.isArray(capJson?.events)
                ? capJson.events
                : [];
              transcript = events
                .filter((ev) => Array.isArray(ev?.segs) && ev.tStartMs != null)
                .map((ev) => ({
                  t: Math.round((Number(ev.tStartMs) / 1000) * 10) / 10,
                  text: (ev.segs || [])
                    .map((s) => s?.utf8 || "")
                    .join("")
                    .replace(/\s+/g, " ")
                    .trim(),
                }))
                .filter((c: CaptionLine) => c.text.length > 0);
            }
          }
        } catch {
          // Caption parse failure is non-fatal
        }
      }
    }
  } catch {
    // Non-fatal
  }

  return { title, duration, isLive, transcript };
}

async function callGeminiWithKey(
  apiKey: string,
  parts: Array<Record<string, unknown>>
): Promise<{ clips: RawClip[] } | { retryableError: string } | { fatalError: string }> {
  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey.trim()
    )}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
        },
      }),
    });

    if (res.status === 429) {
      return { retryableError: "Gemini key rate limit / quota reached" };
    }
    if (res.status === 401 || res.status === 403) {
      return { retryableError: "Gemini key is invalid or unauthorized" };
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      if (res.status === 404 && model !== models[models.length - 1]) {
        continue;
      }
      return { fatalError: `Gemini API error (${res.status}): ${errText.slice(0, 200)}` };
    }

    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    try {
      const parsed = JSON.parse(cleaned);
      const clips = Array.isArray(parsed?.clips)
        ? parsed.clips
        : Array.isArray(parsed)
          ? parsed
          : [];
      return { clips };
    } catch {
      return { fatalError: "Gemini returned non-JSON response. Please try again." };
    }
  }

  return { fatalError: "No Gemini model available for this key." };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const youtubeUrl = typeof body?.youtubeUrl === "string" ? body.youtubeUrl.trim() : "";
    const frames = Array.isArray(body?.frames)
      ? (body.frames as Array<{ t: number; b64: string }>)
      : [];
    const clientDuration = Number(body?.duration) || 0;
    const targetLength = Number(body?.length) || 60;
    const count = Math.min(15, Math.max(1, Number(body?.count) || 5));
    const keys: string[] = Array.isArray(body?.keys)
      ? body.keys.filter((k: unknown): k is string => typeof k === "string" && k.trim().length > 10)
      : [];

    let title = typeof body?.title === "string" && body.title ? body.title : "Video";
    let duration = clientDuration;
    let isLive = false;
    let transcript: CaptionLine[] = [];

    if (youtubeUrl) {
      const yt = await fetchYoutubeContext(youtubeUrl);
      title = yt.title || title;
      if (yt.duration > 0) duration = yt.duration;
      isLive = yt.isLive;
      transcript = yt.transcript;
    }

    if (keys.length === 0) {
      return NextResponse.json(
        {
          error: "Add a free Google Gemini API key first to analyze viral stories.",
          title,
          duration,
          isLive,
        },
        { status: 400 }
      );
    }

    const durationDesc = duration > 0 ? `${Math.round(duration)} seconds` : "unknown duration";
    const lengthGuidance =
      targetLength > 0
        ? `Each clip should be approximately ${targetLength} seconds long (within +/- 5s).`
        : "Each clip should be 30 to 90 seconds long based on natural story boundaries.";

    const parts: Array<Record<string, unknown>> = [];

    if (transcript.length > 0) {
      const sampledTranscript = transcript
        .slice(0, 600)
        .map((c) => `[${c.t}s] ${c.text}`)
        .join("\n");
      parts.push({
        text: `You are an expert short-form viral video editor. Analyze this video ("${title}", ${durationDesc}) and find the top ${count} self-contained viral story clips.\n${lengthGuidance}\nReturn strict JSON: {"clips":[{"start":number,"end":number,"title":"catchy short title","score":number(70-99),"reason":"why this story hooks viewers","captions":[{"t":number,"text":"short phrase <=5 words"}]}]}\n\nTranscript:\n${sampledTranscript}`,
      });
    } else if (frames.length > 0) {
      parts.push({
        text: `You are an expert short-form viral video editor. Below are ${frames.length} timestamped frames from a video ("${title}", ${durationDesc}). Identify the top ${count} most engaging, non-overlapping clip windows.\n${lengthGuidance}\nReturn strict JSON: {"clips":[{"start":number,"end":number,"title":"catchy short title","score":number(70-99),"reason":"why this visual segment is engaging","captions":[{"t":number,"text":"short punchy hook phrase"}]}]}`,
      });
      for (const frame of frames.slice(0, 24)) {
        if (!frame.b64) continue;
        parts.push({ text: `Frame at ${Math.round(frame.t * 10) / 10}s:` });
        parts.push({
          inlineData: {
            mimeType: "image/jpeg",
            data: frame.b64,
          },
        });
      }
    } else if (youtubeUrl) {
      parts.push({
        text: `You are an expert short-form viral video editor. Analyze the YouTube video "${title}" (${youtubeUrl}, duration: ${durationDesc}). Suggest ${count} likely high-retention story/highlight segments spread across the video timeline.\n${lengthGuidance}\nReturn strict JSON: {"clips":[{"start":number,"end":number,"title":"catchy short title","score":number(70-99),"reason":"hook/story explanation","captions":[{"t":number,"text":"short punchy caption"}]}]}`,
      });
    } else {
      return NextResponse.json(
        { error: "Provide a YouTube URL or upload a video to analyze." },
        { status: 400 }
      );
    }

    let lastError = "No valid Gemini key succeeded.";
    for (const key of keys) {
      const outcome = await callGeminiWithKey(key, parts);
      if ("clips" in outcome) {
        const sanitized: RawClip[] = outcome.clips
          .filter((c) => Number.isFinite(Number(c?.start)) && Number.isFinite(Number(c?.end)))
          .map((c, idx) => {
            const start = Math.max(0, Number(c.start));
            const rawEnd = Number(c.end);
            const end = rawEnd > start ? rawEnd : start + (targetLength || 60);
            const clipCaps = Array.isArray(c.captions) && c.captions.length > 0
              ? c.captions
                  .filter((cap) => Number.isFinite(Number(cap?.t)) && cap?.text)
                  .map((cap) => ({ t: Number(cap.t), text: String(cap.text) }))
              : transcript.filter((cap) => cap.t >= start && cap.t <= end);

            return {
              start,
              end,
              title: String(c.title || `Viral Story #${idx + 1}`),
              score: Math.min(99, Math.max(50, Math.round(Number(c.score) || 85))),
              reason: String(
                c.reason || "High-retention hook and complete story arc detected by Gemini."
              ),
              captions: clipCaps,
            };
          });

        return NextResponse.json({
          clips: sanitized,
          title,
          duration,
          isLive,
          transcriptCount: transcript.length,
          mode:
            transcript.length > 0
              ? "gemini-transcript"
              : frames.length > 0
                ? "gemini-frames"
                : "gemini-url",
        });
      }

      if ("retryableError" in outcome) {
        lastError = outcome.retryableError;
        continue;
      }
      return NextResponse.json({ error: outcome.fatalError }, { status: 502 });
    }

    return NextResponse.json({ error: lastError }, { status: 429 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Analysis failed" },
      { status: 500 }
    );
  }
}
