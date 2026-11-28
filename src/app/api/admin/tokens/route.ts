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
    const action = body?.action === "debit" ? "debit" : "credit";
    const amount = Math.floor(Number(body?.amount) || 0);
    const note =
      typeof body?.note === "string" && body.note.trim()
        ? body.note.trim()
        : action === "credit"
          ? "Admin manual top-up"
          : "Admin adjustment";

    if (!userId || amount <= 0) {
      return NextResponse.json(
        { error: "Valid userId and positive amount are required." },
        { status: 400 }
      );
    }

    const { data: target, error: fetchErr } = await adminClient
      .from("profiles")
      .select("id, email, token_balance")
      .eq("id", userId)
      .single();

    if (fetchErr || !target) {
      return NextResponse.json({ error: "Target user not found." }, { status: 404 });
    }

    const delta = action === "credit" ? amount : -amount;
    const nextBalance = Math.max(0, Number(target.token_balance || 0) + delta);

    const { error: updateErr } = await adminClient
      .from("profiles")
      .update({
        token_balance: nextBalance,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    await Promise.all([
      adminClient.from("token_ledger").insert({
        user_id: userId,
        amount: delta,
        action: action === "credit" ? "admin_credit" : "admin_debit",
        description: `Admin ${action}: ${note}`,
        balance_after: nextBalance,
      }),
      adminClient.from("admin_audit_logs").insert({
        admin_id: guard.adminId,
        admin_name: guard.adminName,
        action: action === "credit" ? "credit_tokens" : "debit_tokens",
        target_user_id: userId,
        target_user_email: target.email,
        amount: delta,
        details: note,
      }),
    ]);

    return NextResponse.json({
      success: true,
      userId,
      token_balance: nextBalance,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update tokens" },
      { status: 500 }
    );
  }
}
