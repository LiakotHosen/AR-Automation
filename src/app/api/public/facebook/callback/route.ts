import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/apiAuth";
import {
  FB_OAUTH_TX_COOKIE,
  attachFbCookieTokens,
  discoverPagesForToken,
  saveFbPagesForActor,
} from "@/lib/facebookServer";
import {
  GRAPH_VERSION,
  getRequestOrigin,
  sanitizeApiError,
  timingSafeEqualStr,
  unsealJson,
} from "@/lib/security";

interface FbOauthTx {
  state: string;
  appId: string;
  appSecret: string;
  redirectUri: string;
}

export async function GET(req: Request) {
  const origin = getRequestOrigin(req);
  const redirectBack = (params: Record<string, string>) => {
    const url = new URL("/app/pages", origin);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
    const res = NextResponse.redirect(url);
    res.cookies.delete(FB_OAUTH_TX_COOKIE);
    return res;
  };

  const auth = await requireApiActor();
  if (!auth.ok) {
    return redirectBack({ error: "Please sign in before connecting Facebook." });
  }

  const reqUrl = new URL(req.url);
  const oauthError = reqUrl.searchParams.get("error_description") || reqUrl.searchParams.get("error");
  if (oauthError) {
    return redirectBack({ error: sanitizeApiError(oauthError, "Facebook login cancelled.") });
  }

  const code = reqUrl.searchParams.get("code") || "";
  const state = reqUrl.searchParams.get("state") || "";

  const cookieStore = await cookies();
  const tx = unsealJson<FbOauthTx>(cookieStore.get(FB_OAUTH_TX_COOKIE)?.value);

  if (!tx || !code || !state || !timingSafeEqualStr(state, tx.state)) {
    return redirectBack({ error: "Invalid or expired Facebook OAuth state. Please try again." });
  }

  try {
    // 1. Exchange authorization code for short-lived token
    const tokenUrl = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`);
    tokenUrl.searchParams.set("client_id", tx.appId);
    tokenUrl.searchParams.set("redirect_uri", tx.redirectUri);
    tokenUrl.searchParams.set("client_secret", tx.appSecret);
    tokenUrl.searchParams.set("code", code);

    const tokenRes = await fetch(tokenUrl.toString(), {
      method: "GET",
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      error?: { message?: string };
    };
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error?.message || "Failed to exchange Facebook OAuth code.");
    }

    // 2. Exchange for long-lived user access token (~60 days; Page tokens derived from it don't expire)
    let userToken = tokenData.access_token;
    try {
      const longUrl = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`);
      longUrl.searchParams.set("grant_type", "fb_exchange_token");
      longUrl.searchParams.set("client_id", tx.appId);
      longUrl.searchParams.set("client_secret", tx.appSecret);
      longUrl.searchParams.set("fb_exchange_token", userToken);

      const longRes = await fetch(longUrl.toString(), {
        method: "GET",
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      });
      const longData = (await longRes.json()) as { access_token?: string };
      if (longRes.ok && longData.access_token) {
        userToken = longData.access_token;
      }
    } catch {
      // Fallback to short-lived token if long-lived exchange isn't available
    }

    // 3. Discover managed pages & persist securely
    const account = await discoverPagesForToken(userToken);
    const { saved, allCookiePages } = await saveFbPagesForActor(auth.actor, account, userToken);

    const url = new URL("/app/pages", origin);
    url.searchParams.set("connected", "1");
    url.searchParams.set("imported", String(saved.length));
    const res = NextResponse.redirect(url);
    res.cookies.delete(FB_OAUTH_TX_COOKIE);
    attachFbCookieTokens(res, allCookiePages);
    return res;
  } catch (err) {
    return redirectBack({
      error: sanitizeApiError(err, "Failed to complete Facebook connection."),
    });
  }
}
