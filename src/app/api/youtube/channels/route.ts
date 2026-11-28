import { NextResponse } from "next/server";
import { requireApiActor } from "@/lib/apiAuth";
import { isValidExternalId } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabaseServer";
import {
  attachYtCookieTokens,
  listSanitizedYtChannels,
  readYtCookieTokens,
} from "@/lib/youtubeServer";

export async function GET() {
  const auth = await requireApiActor();
  if (!auth.ok) return auth.response;

  const channels = await listSanitizedYtChannels(auth.actor);
  return NextResponse.json({ channels });
}

export async function DELETE(req: Request) {
  const auth = await requireApiActor();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const channelId = searchParams.get("channelId") || "";
  if (!isValidExternalId(channelId)) {
    return NextResponse.json({ error: "Invalid channelId." }, { status: 400 });
  }

  const existing = await readYtCookieTokens();
  const filtered = existing.filter(
    (c) => c.channel_id !== channelId && c.id !== channelId
  );

  if (auth.actor.mode === "supabase" && auth.actor.userId) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin
        .from("yt_channels")
        .delete()
        .eq("user_id", auth.actor.userId)
        .or(`channel_id.eq.${channelId},id.eq.${channelId}`);
    }
  }

  const res = NextResponse.json({ success: true });
  attachYtCookieTokens(res, filtered);
  return res;
}
