import { NextResponse, connection } from "next/server";
import { DEFAULT_PLATFORM_CONFIG } from "@/lib/config";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isServerSupabaseConfigured,
} from "@/lib/supabaseServer";

export async function GET() {
  await connection();
  if (!isServerSupabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      config: DEFAULT_PLATFORM_CONFIG,
    });
  }

  try {
    const reader =
      createSupabaseAdminClient() || (await createSupabaseServerClient());
    if (!reader) {
      return NextResponse.json({
        configured: false,
        config: DEFAULT_PLATFORM_CONFIG,
      });
    }

    const { data, error } = await reader
      .from("platform_settings")
      .select("*")
      .eq("id", "default")
      .single();

    if (error || !data) {
      return NextResponse.json({
        configured: true,
        config: DEFAULT_PLATFORM_CONFIG,
      });
    }

    return NextResponse.json({
      configured: true,
      config: {
        brandName: data.brand_name || DEFAULT_PLATFORM_CONFIG.brandName,
        tagline: DEFAULT_PLATFORM_CONFIG.tagline,
        supportWhatsApp:
          data.support_whatsapp || DEFAULT_PLATFORM_CONFIG.supportWhatsApp,
        supportWhatsAppDisplay:
          data.support_whatsapp_display ||
          DEFAULT_PLATFORM_CONFIG.supportWhatsAppDisplay,
        supportFacebookUrl:
          data.support_facebook_url ||
          DEFAULT_PLATFORM_CONFIG.supportFacebookUrl,
        supportEmail:
          data.support_email || DEFAULT_PLATFORM_CONFIG.supportEmail,
        plans: data.plans || DEFAULT_PLATFORM_CONFIG.plans,
        announcement: data.announcement || "",
        maintenanceMode: Boolean(data.maintenance_mode),
      },
    });
  } catch {
    return NextResponse.json({
      configured: true,
      config: DEFAULT_PLATFORM_CONFIG,
    });
  }
}
