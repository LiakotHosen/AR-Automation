import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  requireAdminUser,
} from "@/lib/supabaseServer";

export async function POST(req: Request) {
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
      { error: "Admin service unavailable" },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const userId = typeof body?.userId === "string" ? body.userId.trim() : "";
    const role =
      body?.role === "admin" || body?.role === "individual"
        ? (body.role as "admin" | "individual")
        : undefined;
    const status =
      body?.status === "active" || body?.status === "suspended"
        ? (body.status as "active" | "suspended")
        : undefined;

    if (!userId || (!role && !status)) {
      return NextResponse.json(
        { error: "Provide userId and role or status." },
        { status: 400 }
      );
    }

    if (userId === guard.adminId && (role === "individual" || status === "suspended")) {
      return NextResponse.json(
        { error: "You cannot demote or suspend your own active admin account." },
        { status: 400 }
      );
    }

    const { data: target, error: fetchErr } = await adminClient
      .from("profiles")
      .select("id, email, role, status")
      .eq("id", userId)
      .single();

    if (fetchErr || !target) {
      return NextResponse.json({ error: "Target user not found." }, { status: 404 });
    }

    const updates: Record<string, string> = {
      updated_at: new Date().toISOString(),
    };
    if (role) updates.role = role;
    if (status) updates.status = status;

    const { error: updateErr } = await adminClient
      .from("profiles")
      .update(updates)
      .eq("id", userId);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    await adminClient.from("admin_audit_logs").insert({
      admin_id: guard.adminId,
      admin_name: guard.adminName,
      action: "change_role",
      target_user_id: userId,
      target_user_email: target.email,
      details: [
        role ? `Role -> ${role}` : null,
        status ? `Status -> ${status}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
    });

    return NextResponse.json({
      success: true,
      userId,
      role: role ?? target.role,
      status: status ?? target.status,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update user" },
      { status: 500 }
    );
  }
}
