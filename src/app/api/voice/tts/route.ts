import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { text, voice, provider, apiKey } = await req.json();

    if (!text) {
      return NextResponse.json({ error: "No text provided" }, { status: 400 });
    }

    if (provider === "elevenlabs" && apiKey) {
      // Direct call to ElevenLabs Text to Speech API
      const voiceId = voice || "21m00Tcm4TlvDq8ikWAM"; // Default Rachel / Sarah
      const response = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": apiKey,
          },
          body: JSON.stringify({
            text,
            model_id: "eleven_multilingual_v2",
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.75,
            },
          }),
        }
      );

      if (!response.ok) {
        const error = await response.text();
        return NextResponse.json({ error }, { status: 400 });
      }

      const audioBuffer = await response.arrayBuffer();
      return new NextResponse(audioBuffer, {
        headers: { "Content-Type": "audio/mpeg" },
      });
    }

    // Default sample speech audio if no private API key passed
    return NextResponse.json({
      success: true,
      audioUrl: "https://actions.google.com/sounds/v1/speech/greeting_male.ogg",
      voice: voice || "alloy",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
