import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  requireAdminUser,
} from "@/lib/supabaseServer";

export async function GET() {
  const guard = await requireAdminUser();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.error, demoMode: guard.demoMode ?? false },
      { status: guard.status }
    );
  }

  const adminClient = createSupabaseAdminClient();
  if (!adminClient) {
    return NextResponse.json(
      { error: "Admin service client unavailable", demoMode: true },
      { status: 503 }
    );
  }

  const [profilesRes, pagesRes, auditRes] = await Promise.all([
    adminClient
      .from("profiles")
      .select("id, display_name, email, role, status, token_balance, created_at")
      .order("created_at", { ascending: false }),
    adminClient.from("fb_pages").select("user_id"),
    adminClient
      .from("admin_audit_logs")
      .select("id, admin_name, target_user_email, action, amount, details, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (profilesRes.error) {
    return NextResponse.json(
      { error: profilesRes.error.message },
      { status: 500 }
    );
  }

  const pageCounts = new Map<string, number>();
  for (const row of pagesRes.data || []) {
    const uid = String(row.user_id || "");
    pageCounts.set(uid, (pageCounts.get(uid) || 0) + 1);
  }

  const users = (profilesRes.data || []).map((p) => ({
    id: p.id,
    display_name: p.display_name || p.email?.split("@")[0] || "User",
    email: p.email,
    role: p.role === "admin" ? ("admin" as const) : ("individual" as const),
    token_balance: Number(p.token_balance || 0),
    connected_pages_count: pageCounts.get(p.id) || 0,
    created_at: new Date(p.created_at).toISOString().slice(0, 10),
    status: p.status === "suspended" ? ("suspended" as const) : ("active" as const),
  }));

  const auditLogs = (auditRes.data || []).map((log) => ({
    id: log.id,
    admin_name: log.admin_name || "Admin",
    target_user: log.target_user_email || "System",
    action: log.action,
    amount: log.amount ?? undefined,
    note: log.details || "",
    timestamp: new Date(log.created_at).toLocaleString(),
  }));

  return NextResponse.json({ users, auditLogs });
}
