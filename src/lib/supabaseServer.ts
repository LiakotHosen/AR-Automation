import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export function isServerSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

export function isAdminServiceConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where setting cookies is not allowed
        }
      },
    },
  });
}

export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export interface AdminGuardResult {
  ok: true;
  adminId: string;
  adminEmail: string;
  adminName: string;
}

export interface AdminGuardFailure {
  ok: false;
  status: number;
  error: string;
  demoMode?: boolean;
}

/**
 * Verifies the caller is signed in and has role === 'admin' in public.profiles.
 */
export async function requireAdminUser(): Promise<
  AdminGuardResult | AdminGuardFailure
> {
  if (!isServerSupabaseConfigured() || !isAdminServiceConfigured()) {
    return {
      ok: false,
      status: 503,
      error: "Supabase credentials (.env.local) are not configured yet.",
      demoMode: true,
    };
  }

  const supabase = await createSupabaseServerClient();
  const adminClient = createSupabaseAdminClient();
  if (!supabase || !adminClient) {
    return {
      ok: false,
      status: 503,
      error: "Supabase client initialization failed.",
      demoMode: true,
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, status: 401, error: "Unauthorized — please sign in." };
  }

  const { data: profile, error: profError } = await adminClient
    .from("profiles")
    .select("id, email, display_name, role, status")
    .eq("id", user.id)
    .single();

  if (profError || !profile) {
    return { ok: false, status: 403, error: "Profile not found." };
  }

  if (profile.status === "suspended") {
    return { ok: false, status: 403, error: "Account is suspended." };
  }

  if (profile.role !== "admin") {
    return {
      ok: false,
      status: 403,
      error: "Forbidden — Administrator privileges required.",
    };
  }

  return {
    ok: true,
    adminId: profile.id,
    adminEmail: profile.email,
    adminName: profile.display_name || profile.email,
  };
}
