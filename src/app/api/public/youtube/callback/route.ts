import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/apiAuth";
import {
  getRequestOrigin,
  sanitizeApiError,
  timingSafeEqualStr,
  unsealJson,
} from "@/lib/security";
import {
  StoredYtChannelToken,
  YT_OAUTH_TX_COOKIE,
  attachYtCookieTokens,
  saveYtChannelForActor,
} from "@/lib/youtubeServer";

interface YtOauthTx {
  state: string;
  codeVerifier: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export async function GET(req: Request) {
  const origin = getRequestOrigin(req);
  const redirectBack = (params: Record<string, string>) => {
    const url = new URL("/app/youtube", origin);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
    const res = NextResponse.redirect(url);
    res.cookies.delete(YT_OAUTH_TX_COOKIE);
    return res;
  };

  const auth = await requireApiActor();
  if (!auth.ok) {
    return redirectBack({ error: "Please sign in before connecting YouTube." });
  }

  const reqUrl = new URL(req.url);
  const oauthError = reqUrl.searchParams.get("error");
  if (oauthError) {
    return redirectBack({ error: sanitizeApiError(oauthError, "Google OAuth cancelled.") });
  }

  const code = reqUrl.searchParams.get("code") || "";
  const state = reqUrl.searchParams.get("state") || "";

  const cookieStore = await cookies();
  const tx = unsealJson<YtOauthTx>(cookieStore.get(YT_OAUTH_TX_COOKIE)?.value);

  if (!tx || !code || !state || !timingSafeEqualStr(state, tx.state)) {
    return redirectBack({
      error: "Invalid or expired YouTube OAuth state. Please try connecting again.",
    });
  }

  try {
    // 1. Exchange authorization code + PKCE verifier for tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: tx.clientId,
        client_secret: tx.clientSecret,
        redirect_uri: tx.redirectUri,
        grant_type: "authorization_code",
        code_verifier: tx.codeVerifier,
      }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error_description?: string;
      error?: string;
    };

    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(
        tokenData.error_description || tokenData.error || "Failed to exchange Google OAuth code."
      );
    }

    // 2. Fetch user's YouTube channel metadata
    const chRes = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      }
    );
    const chData = (await chRes.json()) as {
      items?: Array<{
        id: string;
        snippet?: {
          title?: string;
          thumbnails?: { default?: { url?: string }; medium?: { url?: string } };
        };
      }>;
      error?: { message?: string };
    };

    if (!chRes.ok || chData.error) {
      throw new Error(chData.error?.message || "Failed to fetch YouTube channel profile.");
    }

    const firstChannel = chData.items?.[0];
    if (!firstChannel) {
      throw new Error(
        "No YouTube channel found on this Google account. Create a channel on YouTube first."
      );
    }

    const channelRecord: StoredYtChannelToken = {
      id: `yt_ch_${firstChannel.id}`,
      channel_id: firstChannel.id,
      title: firstChannel.snippet?.title || `YouTube Channel ${firstChannel.id}`,
      thumbnail_url:
        firstChannel.snippet?.thumbnails?.medium?.url ||
        firstChannel.snippet?.thumbnails?.default?.url,
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token || "",
      expires_at: Date.now() + (tokenData.expires_in || 3600) * 1000,
      client_id: tx.clientId,
      client_secret: tx.clientSecret,
      daily_quota_used: 1, // channels.list = 1 unit
    };

    const allChannels = await saveYtChannelForActor(auth.actor, channelRecord);

    const url = new URL("/app/youtube", origin);
    url.searchParams.set("connected", "1");
    url.searchParams.set("channel", channelRecord.title);
    const res = NextResponse.redirect(url);
    res.cookies.delete(YT_OAUTH_TX_COOKIE);
    attachYtCookieTokens(res, allChannels);
    return res;
  } catch (err) {
    return redirectBack({
      error: sanitizeApiError(err, "Failed to connect YouTube channel."),
    });
  }
}
