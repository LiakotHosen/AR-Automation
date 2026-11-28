import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isServerSupabaseConfigured,
} from "@/lib/supabaseServer";

export async function GET() {
  if (!isServerSupabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      authenticated: false,
      profile: null,
      tokenHistory: [],
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({
      configured: false,
      authenticated: false,
      profile: null,
      tokenHistory: [],
    });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({
      configured: true,
      authenticated: false,
      profile: null,
      tokenHistory: [],
    });
  }

  const reader = createSupabaseAdminClient() || supabase;

  const { data: profile } = await reader
    .from("profiles")
    .select("id, email, display_name, avatar_url, role, status, token_balance, storage_used, storage_limit, timezone")
    .eq("id", user.id)
    .single();

  const { data: ledger } = await reader
    .from("token_ledger")
    .select("id, amount, action, description, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return NextResponse.json({
    configured: true,
    authenticated: true,
    profile: profile ?? {
      id: user.id,
      email: user.email || "",
      display_name: user.user_metadata?.full_name || user.email?.split("@")[0] || "User",
      role: "individual",
      status: "active",
      token_balance: 20,
      storage_used: 0,
      storage_limit: 10737418240,
      timezone: "Asia/Dhaka",
    },
    tokenHistory: (ledger || []).map((entry) => ({
      id: entry.id,
      amount: entry.amount,
      action: entry.action,
      description: entry.description || entry.action,
      date: new Date(entry.created_at).toLocaleDateString(),
    })),
  });
}

export async function PATCH(req: Request) {
  if (!isServerSupabaseConfigured()) {
    return NextResponse.json({ configured: false });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable" }, { status: 500 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const updates: Record<string, string> = {};
  if (typeof body?.display_name === "string" && body.display_name.trim()) {
    updates.display_name = body.display_name.trim();
  }
  if (typeof body?.timezone === "string" && body.timezone.trim()) {
    updates.timezone = body.timezone.trim();
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const writer = createSupabaseAdminClient() || supabase;
  const { data, error } = await writer
    .from("profiles")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", user.id)
    .select("id, email, display_name, role, token_balance, storage_used, storage_limit, timezone")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ profile: data });
}
