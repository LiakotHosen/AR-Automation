import { NextResponse } from "next/server";

function maskKey(key: string): string {
  const k = key.trim();
  if (k.length <= 8) return "••••" + k.slice(-2);
  return `${k.slice(0, 4)}••••${k.slice(-4)}`;
}

async function checkSingleGeminiKey(rawKey: string) {
  const key = rawKey.trim();
  const masked = maskKey(key);
  if (!key || key.length < 15) {
    return {
      key,
      masked,
      status: "bad" as const,
      message: "Key format looks invalid (expected AIza... or AQ...).",
    };
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
      { method: "GET", cache: "no-store" }
    );

    if (res.ok) {
      return {
        key,
        masked,
        status: "ok" as const,
        message: "Connected",
      };
    }

    const bodyText = await res.text().catch(() => "");
    if (res.status === 429 || /quota|rate|limit/i.test(bodyText)) {
      return {
        key,
        masked,
        status: "limit" as const,
        message: "Rate limit / quota reached",
      };
    }

    return {
      key,
      masked,
      status: "bad" as const,
      message: "Invalid or expired Gemini API key",
    };
  } catch (err) {
    return {
      key,
      masked,
      status: "bad" as const,
      message: err instanceof Error ? err.message : "Network error while verifying key",
    };
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const inputKeys: string[] = Array.isArray(body?.keys)
      ? body.keys
      : typeof body?.key === "string"
        ? [body.key]
        : [];

    if (inputKeys.length === 0) {
      return NextResponse.json({ error: "No API keys provided" }, { status: 400 });
    }

    const results = await Promise.all(inputKeys.slice(0, 20).map(checkSingleGeminiKey));
    return NextResponse.json({ results });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to validate key" },
      { status: 500 }
    );
  }
}
