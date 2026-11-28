import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  requireAdminUser,
} from "@/lib/supabaseServer";

export async function PUT(req: Request) {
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
    const payload = {
      id: "default",
      brand_name: String(body?.brandName || "AR Automation").trim(),
      support_email: String(body?.supportEmail || "support@arautomation.live").trim(),
      support_whatsapp: String(body?.supportWhatsApp || "8801700000000").replace(/\D/g, ""),
      support_whatsapp_display: String(body?.supportWhatsAppDisplay || "+880 1700-000000").trim(),
      support_facebook_url: String(body?.supportFacebookUrl || "https://facebook.com").trim(),
      announcement: String(body?.announcement || "").trim(),
      maintenance_mode: Boolean(body?.maintenanceMode),
      updated_at: new Date().toISOString(),
    };

    const { error } = await adminClient
      .from("platform_settings")
      .upsert(payload, { onConflict: "id" });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await adminClient.from("admin_audit_logs").insert({
      admin_id: guard.adminId,
      admin_name: guard.adminName,
      action: "update_settings",
      target_user_email: "Platform",
      details: `Updated brand/support settings (Maintenance: ${payload.maintenance_mode ? "ON" : "OFF"})`,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
