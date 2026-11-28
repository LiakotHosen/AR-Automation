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
    const plans = body?.plans;
    if (!plans?.basic || !plans?.pro || !plans?.ultra) {
      return NextResponse.json(
        { error: "Invalid plans payload." },
        { status: 400 }
      );
    }

    const computePerVideo = (price: number, tokens: number) =>
      tokens > 0 ? `$${(price / tokens).toFixed(4)}` : "$0.0000";

    const normalizedPlans = {
      basic: {
        name: String(plans.basic.name || "Basic"),
        price: Number(plans.basic.price) || 5,
        tokens: Number(plans.basic.tokens) || 800,
        pricePerVideo: computePerVideo(
          Number(plans.basic.price) || 5,
          Number(plans.basic.tokens) || 800
        ),
      },
      pro: {
        name: String(plans.pro.name || "Pro"),
        price: Number(plans.pro.price) || 10,
        tokens: Number(plans.pro.tokens) || 1700,
        pricePerVideo: computePerVideo(
          Number(plans.pro.price) || 10,
          Number(plans.pro.tokens) || 1700
        ),
        popular: true,
      },
      ultra: {
        name: String(plans.ultra.name || "Ultra Pro"),
        price: Number(plans.ultra.price) || 20,
        tokens: Number(plans.ultra.tokens) || 4000,
        pricePerVideo: computePerVideo(
          Number(plans.ultra.price) || 20,
          Number(plans.ultra.tokens) || 4000
        ),
      },
    };

    const { error } = await adminClient
      .from("platform_settings")
      .upsert(
        {
          id: "default",
          plans: normalizedPlans,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await adminClient.from("admin_audit_logs").insert({
      admin_id: guard.adminId,
      admin_name: guard.adminName,
      action: "update_plan",
      target_user_email: "Pricing Tiers",
      details: `Basic $${normalizedPlans.basic.price} (${normalizedPlans.basic.tokens}t), Pro $${normalizedPlans.pro.price} (${normalizedPlans.pro.tokens}t), Ultra $${normalizedPlans.ultra.price} (${normalizedPlans.ultra.tokens}t)`,
    });

    return NextResponse.json({ success: true, plans: normalizedPlans });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save pricing" },
      { status: 500 }
    );
  }
}
