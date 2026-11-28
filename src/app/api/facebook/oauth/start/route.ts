import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/apiAuth";
import { FB_OAUTH_TX_COOKIE } from "@/lib/facebookServer";
import {
  GRAPH_VERSION,
  getCookieOptions,
  getRequestOrigin,
  isValidExternalId,
  sealJson,
} from "@/lib/security";

export async function POST(req: Request) {
  const auth = await requireApiActor();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const appId = typeof body?.appId === "string" ? body.appId.trim() : "";
    const appSecret = typeof body?.appSecret === "string" ? body.appSecret.trim() : "";

    if (!isValidExternalId(appId) || !appSecret || appSecret.length < 8) {
      return NextResponse.json(
        { error: "Please save your Meta App ID & App Secret in Settings first." },
        { status: 400 }
      );
    }

    const origin = getRequestOrigin(req);
    const redirectUri = `${origin}/api/public/facebook/callback`;
    const state = crypto.randomBytes(32).toString("base64url");

    const authUrl = new URL(`https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`);
    authUrl.searchParams.set("client_id", appId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set(
      "scope",
      "pages_show_list,pages_manage_posts,pages_read_engagement"
    );

    const res = NextResponse.json({ authUrl: authUrl.toString() });
    res.cookies.set(
      FB_OAUTH_TX_COOKIE,
      sealJson({ state, appId, appSecret, redirectUri }),
      getCookieOptions(600)
    );
    return res;
  } catch {
    return NextResponse.json(
      { error: "Failed to initiate Facebook OAuth." },
      { status: 500 }
    );
  }
}
