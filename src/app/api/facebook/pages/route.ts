import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/apiAuth";
import {
  attachFbCookieTokens,
  discoverPagesForToken,
  listSanitizedFbPages,
  readFbCookieTokens,
  saveFbPagesForActor,
} from "@/lib/facebookServer";
import { isValidExternalId, sanitizeApiError } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabaseServer";

export async function GET() {
  const auth = await requireApiActor();
  if (!auth.ok) return auth.response;

  const pages = await listSanitizedFbPages(auth.actor);
  return NextResponse.json({ pages });
}

export async function POST(req: Request) {
  const auth = await requireApiActor();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const rawTokens: unknown = body?.tokens;
    if (!Array.isArray(rawTokens) || rawTokens.length === 0) {
      return NextResponse.json(
        { error: "Provide at least one Meta Graph API token." },
        { status: 400 }
      );
    }

    const tokens = rawTokens
      .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      .slice(0, 10);

    if (tokens.length === 0) {
      return NextResponse.json(
        { error: "No valid access tokens provided." },
        { status: 400 }
      );
    }

    let latestPages = await readFbCookieTokens();
    const importedPages = [];

    for (const token of tokens) {
      const account = await discoverPagesForToken(token);
      const { saved, allCookiePages } = await saveFbPagesForActor(
        auth.actor,
        account,
        token.trim()
      );
      latestPages = allCookiePages;
      // Keep in-memory cookie list synced for multiple tokens in one batch
      for (const p of account.pages) {
        const idx = latestPages.findIndex((x) => x.page_id === p.page_id);
        const item = {
          id: `fb_page_${p.page_id}`,
          account_id: `fb_acc_${account.fbUserId}`,
          page_id: p.page_id,
          name: p.name,
          category: p.category,
          followers_count: p.followers_count,
          picture_url: p.picture_url,
          access_token: p.access_token,
        };
        if (idx >= 0) latestPages[idx] = item;
        else latestPages.push(item);
      }
      importedPages.push(...saved);
    }

    const res = NextResponse.json({
      success: true,
      importedCount: importedPages.length,
      pages: importedPages,
    });
    attachFbCookieTokens(res, latestPages);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: sanitizeApiError(err, "Failed to validate Facebook token.") },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const auth = await requireApiActor();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const pageId = searchParams.get("pageId") || "";
  if (!isValidExternalId(pageId)) {
    return NextResponse.json({ error: "Invalid pageId." }, { status: 400 });
  }

  const existing = await readFbCookieTokens();
  const filtered = existing.filter((p) => p.page_id !== pageId && p.id !== pageId);

  if (auth.actor.mode === "supabase" && auth.actor.userId) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin
        .from("fb_pages")
        .delete()
        .eq("user_id", auth.actor.userId)
        .or(`page_id.eq.${pageId},id.eq.${pageId}`);
    }
  }

  const res = NextResponse.json({ success: true });
  attachFbCookieTokens(res, filtered);
  return res;
}
