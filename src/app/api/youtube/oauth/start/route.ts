import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/apiAuth";
import {
  generatePkcePair,
  getCookieOptions,
  getRequestOrigin,
  sealJson,
} from "@/lib/security";
import { YT_OAUTH_TX_COOKIE } from "@/lib/youtubeServer";

export async function POST(req: Request) {
  const auth = await requireApiActor();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const clientId = typeof body?.clientId === "string" ? body.clientId.trim() : "";
    const clientSecret =
      typeof body?.clientSecret === "string" ? body.clientSecret.trim() : "";

    if (!clientId.includes(".apps.googleusercontent.com") || clientSecret.length < 8) {
      return NextResponse.json(
        {
          error:
            "Please save a valid Google OAuth Client ID and Client Secret in Settings first.",
        },
        { status: 400 }
      );
    }

    const origin = getRequestOrigin(req);
    const redirectUri = `${origin}/api/public/youtube/callback`;
    const { state, codeVerifier, codeChallenge } = generatePkcePair();

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set(
      "scope",
      "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly"
    );
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("prompt", "consent");
    authUrl.searchParams.set("include_granted_scopes", "true");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");

    const res = NextResponse.json({ authUrl: authUrl.toString() });
    res.cookies.set(
      YT_OAUTH_TX_COOKIE,
      sealJson({ state, codeVerifier, clientId, clientSecret, redirectUri }),
      getCookieOptions(600)
    );
    return res;
  } catch {
    return NextResponse.json(
      { error: "Failed to initiate YouTube OAuth." },
      { status: 500 }
    );
  }
}
