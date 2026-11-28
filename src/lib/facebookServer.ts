import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ApiActor } from "./apiAuth";
import {
  GRAPH_VERSION,
  getCookieOptions,
  isValidExternalId,
  sanitizeApiError,
  sealJson,
  unsealJson,
} from "./security";
import { createSupabaseAdminClient } from "./supabaseServer";

export const FB_TOKENS_COOKIE = "ar_fb_tokens";
export const FB_OAUTH_TX_COOKIE = "ar_fb_oauth_tx";

export interface StoredFbPageToken {
  id: string;
  account_id: string;
  page_id: string;
  name: string;
  category: string;
  followers_count: number;
  picture_url?: string;
  access_token: string;
}

export interface SanitizedFbPage {
  id: string;
  account_id: string;
  page_id: string;
  name: string;
  category: string;
  followers_count: number;
  picture_url?: string;
  is_connected: boolean;
}

export interface DiscoveredFbAccount {
  fbUserId: string;
  fbUserName: string;
  pages: Array<{
    page_id: string;
    name: string;
    category: string;
    followers_count: number;
    picture_url?: string;
    access_token: string;
  }>;
}

async function graphGet<T>(path: string, accessToken: string): Promise<T> {
  const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  const data = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok || data?.error) {
    throw new Error(data?.error?.message || `Meta Graph API error (${res.status})`);
  }
  return data;
}

export async function discoverPagesForToken(rawToken: string): Promise<DiscoveredFbAccount> {
  const token = rawToken.trim();
  if (!token || token.length < 20) {
    throw new Error("Invalid Facebook access token format.");
  }

  const me = await graphGet<{
    id: string;
    name?: string;
    category?: string;
    fan_count?: number;
    followers_count?: number;
    picture?: { data?: { url?: string } };
  }>("me?fields=id,name,category,fan_count,followers_count,picture{url}", token);

  let discovered: DiscoveredFbAccount["pages"] = [];

  try {
    const accounts = await graphGet<{
      data?: Array<{
        id: string;
        name: string;
        category?: string;
        fan_count?: number;
        followers_count?: number;
        access_token?: string;
        picture?: { data?: { url?: string } };
      }>;
    }>(
      "me/accounts?fields=id,name,category,fan_count,followers_count,access_token,picture{url}&limit=50",
      token
    );

    if (Array.isArray(accounts.data) && accounts.data.length > 0) {
      discovered = accounts.data
        .filter((p) => Boolean(p.id && p.access_token))
        .map((p) => ({
          page_id: p.id,
          name: p.name || `Page ${p.id}`,
          category: p.category || "Page",
          followers_count: Number(p.followers_count ?? p.fan_count ?? 0),
          picture_url: p.picture?.data?.url,
          access_token: p.access_token!,
        }));
    }
  } catch {
    // If token is already a Page Access Token, /me/accounts throws an error.
  }

  // Direct Page Access Token fallback
  if (discovered.length === 0 && (me.category || typeof me.fan_count === "number" || typeof me.followers_count === "number")) {
    discovered = [
      {
        page_id: me.id,
        name: me.name || `Page ${me.id}`,
        category: me.category || "Page",
        followers_count: Number(me.followers_count ?? me.fan_count ?? 0),
        picture_url: me.picture?.data?.url,
        access_token: token,
      },
    ];
  }

  if (discovered.length === 0) {
    throw new Error(
      "No manageable Facebook Pages found for this token. Ensure pages_show_list and pages_manage_posts permissions are granted."
    );
  }

  return {
    fbUserId: me.id,
    fbUserName: me.name || `Facebook Account ${me.id}`,
    pages: discovered,
  };
}

export async function readFbCookieTokens(): Promise<StoredFbPageToken[]> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(FB_TOKENS_COOKIE)?.value;
  const parsed = unsealJson<StoredFbPageToken[]>(raw);
  return Array.isArray(parsed) ? parsed : [];
}

export function attachFbCookieTokens(
  response: NextResponse,
  pages: StoredFbPageToken[]
): void {
  // Keep cookie compact (strip bulky fields if needed, 30-day TTL)
  const compact = pages.slice(0, 15);
  response.cookies.set(FB_TOKENS_COOKIE, sealJson(compact), getCookieOptions(60 * 60 * 24 * 30));
}

export async function saveFbPagesForActor(
  actor: ApiActor,
  account: DiscoveredFbAccount,
  userToken: string
): Promise<{ saved: SanitizedFbPage[]; allCookiePages: StoredFbPageToken[] }> {
  const existing = await readFbCookieTokens();
  const byPageId = new Map<string, StoredFbPageToken>();
  for (const item of existing) {
    byPageId.set(item.page_id, item);
  }

  const accId = `fb_acc_${account.fbUserId}`;
  const newlySaved: SanitizedFbPage[] = [];

  for (const p of account.pages) {
    const entry: StoredFbPageToken = {
      id: `fb_page_${p.page_id}`,
      account_id: accId,
      page_id: p.page_id,
      name: p.name,
      category: p.category,
      followers_count: p.followers_count,
      picture_url: p.picture_url,
      access_token: p.access_token,
    };
    byPageId.set(p.page_id, entry);
    newlySaved.push(sanitizeFbPage(entry));
  }

  if (actor.mode === "supabase" && actor.userId) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      try {
        const { data: accRow } = await admin
          .from("fb_accounts")
          .insert({
            user_id: actor.userId,
            fb_user_id: account.fbUserId,
            name: account.fbUserName,
            access_token: sealJson({ t: userToken }),
            permissions: ["pages_manage_posts", "pages_show_list", "pages_read_engagement"],
            is_valid: true,
          })
          .select("id")
          .single();

        if (accRow?.id) {
          for (const p of account.pages) {
            await admin.from("fb_pages").upsert(
              {
                account_id: accRow.id,
                user_id: actor.userId,
                page_id: p.page_id,
                name: p.name,
                category: p.category,
                followers_count: p.followers_count,
                access_token: sealJson({ t: p.access_token }),
                picture_url: p.picture_url || null,
                is_connected: true,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "user_id,page_id" }
            );
          }
        }
      } catch (err) {
        console.warn("Supabase fb_pages sync skipped:", sanitizeApiError(err, "db sync"));
      }
    }
  }

  return {
    saved: newlySaved,
    allCookiePages: Array.from(byPageId.values()),
  };
}

export function sanitizeFbPage(p: StoredFbPageToken): SanitizedFbPage {
  return {
    id: p.id,
    account_id: p.account_id,
    page_id: p.page_id,
    name: p.name,
    category: p.category,
    followers_count: p.followers_count,
    picture_url: p.picture_url,
    is_connected: true,
  };
}

export async function listSanitizedFbPages(actor: ApiActor): Promise<SanitizedFbPage[]> {
  const fromCookie = await readFbCookieTokens();
  const byPageId = new Map<string, SanitizedFbPage>();
  for (const p of fromCookie) {
    byPageId.set(p.page_id, sanitizeFbPage(p));
  }

  if (actor.mode === "supabase" && actor.userId) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data } = await admin
        .from("fb_pages")
        .select("id, account_id, page_id, name, category, followers_count, picture_url, is_connected")
        .eq("user_id", actor.userId);
      for (const row of data || []) {
        byPageId.set(row.page_id, {
          id: row.id,
          account_id: row.account_id,
          page_id: row.page_id,
          name: row.name,
          category: row.category || "Page",
          followers_count: row.followers_count || 0,
          picture_url: row.picture_url || undefined,
          is_connected: Boolean(row.is_connected),
        });
      }
    }
  }

  return Array.from(byPageId.values());
}

export async function resolveFbPageToken(
  pageId: string,
  actor: ApiActor
): Promise<{ pageId: string; accessToken: string } | null> {
  if (!isValidExternalId(pageId)) return null;

  const fromCookie = await readFbCookieTokens();
  const match = fromCookie.find((p) => p.page_id === pageId || p.id === pageId);
  if (match?.access_token) {
    return { pageId: match.page_id, accessToken: match.access_token };
  }

  if (actor.mode === "supabase" && actor.userId) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data } = await admin
        .from("fb_pages")
        .select("page_id, access_token")
        .eq("user_id", actor.userId)
        .or(`page_id.eq.${pageId},id.eq.${pageId}`)
        .limit(1)
        .maybeSingle();

      if (data?.access_token) {
        const unsealed = unsealJson<{ t: string }>(data.access_token);
        const token = unsealed?.t || data.access_token;
        return { pageId: data.page_id, accessToken: token };
      }
    }
  }

  return null;
}
