import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ApiActor } from "./apiAuth";
import {
  getCookieOptions,
  isValidExternalId,
  sanitizeApiError,
  sealJson,
  unsealJson,
} from "./security";
import { createSupabaseAdminClient } from "./supabaseServer";

export const YT_TOKENS_COOKIE = "ar_yt_tokens";
export const YT_OAUTH_TX_COOKIE = "ar_yt_oauth_tx";

export interface StoredYtChannelToken {
  id: string;
  channel_id: string;
  title: string;
  thumbnail_url?: string;
  access_token: string;
  refresh_token: string;
  expires_at: number; // epoch ms
  client_id: string;
  client_secret: string;
  daily_quota_used: number;
}

export interface SanitizedYtChannel {
  id: string;
  channel_id: string;
  title: string;
  thumbnail_url?: string;
  daily_quota_used: number;
  has_tokens: boolean;
}

export function sanitizeYtChannel(ch: StoredYtChannelToken): SanitizedYtChannel {
  return {
    id: ch.id,
    channel_id: ch.channel_id,
    title: ch.title,
    thumbnail_url: ch.thumbnail_url,
    daily_quota_used: ch.daily_quota_used || 0,
    has_tokens: Boolean(ch.access_token || ch.refresh_token),
  };
}

export async function readYtCookieTokens(): Promise<StoredYtChannelToken[]> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(YT_TOKENS_COOKIE)?.value;
  const parsed = unsealJson<StoredYtChannelToken[]>(raw);
  return Array.isArray(parsed) ? parsed : [];
}

export function attachYtCookieTokens(
  response: NextResponse,
  channels: StoredYtChannelToken[]
): void {
  const compact = channels.slice(0, 6);
  response.cookies.set(YT_TOKENS_COOKIE, sealJson(compact), getCookieOptions(60 * 60 * 24 * 30));
}

export async function saveYtChannelForActor(
  actor: ApiActor,
  channel: StoredYtChannelToken
): Promise<StoredYtChannelToken[]> {
  const existing = await readYtCookieTokens();
  const idx = existing.findIndex(
    (c) => c.channel_id === channel.channel_id || c.id === channel.id
  );
  if (idx >= 0) {
    // Preserve previous refresh_token if Google didn't return a new one
    existing[idx] = {
      ...existing[idx],
      ...channel,
      refresh_token: channel.refresh_token || existing[idx].refresh_token,
    };
  } else {
    existing.push(channel);
  }

  if (actor.mode === "supabase" && actor.userId) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      try {
        // Save OAuth client creds into user_api_keys (sealed)
        await admin.from("user_api_keys").upsert(
          {
            user_id: actor.userId,
            google_client_id: channel.client_id,
            google_client_secret: sealJson({ s: channel.client_secret }),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );

        const { data: existingRow } = await admin
          .from("yt_channels")
          .select("id")
          .eq("user_id", actor.userId)
          .eq("channel_id", channel.channel_id)
          .maybeSingle();

        const rowPayload = {
          user_id: actor.userId,
          channel_id: channel.channel_id,
          title: channel.title,
          thumbnail_url: channel.thumbnail_url || null,
          access_token: sealJson({ t: channel.access_token }),
          refresh_token: sealJson({ t: channel.refresh_token }),
          token_expiry: new Date(channel.expires_at).toISOString(),
          daily_quota_used: channel.daily_quota_used,
        };

        if (existingRow?.id) {
          await admin.from("yt_channels").update(rowPayload).eq("id", existingRow.id);
        } else {
          await admin.from("yt_channels").insert(rowPayload);
        }
      } catch (err) {
        console.warn("Supabase yt_channels sync skipped:", sanitizeApiError(err, "db sync"));
      }
    }
  }

  return existing;
}

export async function listSanitizedYtChannels(
  actor: ApiActor
): Promise<SanitizedYtChannel[]> {
  const fromCookie = await readYtCookieTokens();
  const byChannelId = new Map<string, SanitizedYtChannel>();
  for (const ch of fromCookie) {
    byChannelId.set(ch.channel_id, sanitizeYtChannel(ch));
  }

  if (actor.mode === "supabase" && actor.userId) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data } = await admin
        .from("yt_channels")
        .select("id, channel_id, title, thumbnail_url, daily_quota_used, refresh_token")
        .eq("user_id", actor.userId);
      for (const row of data || []) {
        byChannelId.set(row.channel_id, {
          id: row.id,
          channel_id: row.channel_id,
          title: row.title,
          thumbnail_url: row.thumbnail_url || undefined,
          daily_quota_used: row.daily_quota_used || 0,
          has_tokens: Boolean(row.refresh_token),
        });
      }
    }
  }

  return Array.from(byChannelId.values());
}

export async function resolveYtChannelToken(
  channelId: string,
  actor: ApiActor
): Promise<StoredYtChannelToken | null> {
  if (!isValidExternalId(channelId)) return null;

  const fromCookie = await readYtCookieTokens();
  const match = fromCookie.find(
    (c) => c.channel_id === channelId || c.id === channelId
  );
  if (match) return match;

  if (actor.mode === "supabase" && actor.userId) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data: ch } = await admin
        .from("yt_channels")
        .select("*")
        .eq("user_id", actor.userId)
        .or(`channel_id.eq.${channelId},id.eq.${channelId}`)
        .limit(1)
        .maybeSingle();

      const { data: keys } = await admin
        .from("user_api_keys")
        .select("google_client_id, google_client_secret")
        .eq("user_id", actor.userId)
        .maybeSingle();

      if (ch && keys?.google_client_id && keys?.google_client_secret) {
        const accessObj = unsealJson<{ t: string }>(ch.access_token);
        const refreshObj = unsealJson<{ t: string }>(ch.refresh_token);
        const secretObj = unsealJson<{ s: string }>(keys.google_client_secret);

        return {
          id: ch.id,
          channel_id: ch.channel_id,
          title: ch.title,
          thumbnail_url: ch.thumbnail_url || undefined,
          access_token: accessObj?.t || ch.access_token,
          refresh_token: refreshObj?.t || ch.refresh_token,
          expires_at: ch.token_expiry ? Date.parse(ch.token_expiry) : 0,
          client_id: keys.google_client_id,
          client_secret: secretObj?.s || keys.google_client_secret,
          daily_quota_used: ch.daily_quota_used || 0,
        };
      }
    }
  }

  return null;
}

export async function ensureFreshYtToken(
  channel: StoredYtChannelToken,
  actor: ApiActor
): Promise<{ accessToken: string; updatedChannel: StoredYtChannelToken; refreshed: boolean }> {
  // Valid for at least 60 more seconds
  if (channel.access_token && channel.expires_at > Date.now() + 60_000) {
    return { accessToken: channel.access_token, updatedChannel: channel, refreshed: false };
  }

  if (!channel.refresh_token || !channel.client_id || !channel.client_secret) {
    throw new Error("YouTube refresh token or Google OAuth credentials missing. Please reconnect channel.");
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: channel.client_id,
      client_secret: channel.client_secret,
      refresh_token: channel.refresh_token,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || "Failed to refresh YouTube OAuth token."
    );
  }

  const updatedChannel: StoredYtChannelToken = {
    ...channel,
    access_token: data.access_token,
    expires_at: Date.now() + (data.expires_in || 3600) * 1000,
  };

  if (actor.mode === "supabase" && actor.userId) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin
        .from("yt_channels")
        .update({
          access_token: sealJson({ t: updatedChannel.access_token }),
          token_expiry: new Date(updatedChannel.expires_at).toISOString(),
        })
        .eq("user_id", actor.userId)
        .eq("channel_id", updatedChannel.channel_id);
    }
  }

  return {
    accessToken: updatedChannel.access_token,
    updatedChannel,
    refreshed: true,
  };
}
