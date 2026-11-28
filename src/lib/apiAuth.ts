import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isServerSupabaseConfigured,
} from "./supabaseServer";

export interface ApiActor {
  mode: "supabase" | "local";
  userId: string | null;
}

/**
 * Enforces authenticated Supabase session when Supabase is configured;
 * allows local single-user BYOK mode when .env.local Supabase vars are unset.
 */
export async function requireApiActor(): Promise<
  { ok: true; actor: ApiActor } | { ok: false; response: NextResponse }
> {
  if (!isServerSupabaseConfigured()) {
    return { ok: true, actor: { mode: "local", userId: null } };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication service unavailable." },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized — please sign in first." },
        { status: 401 }
      ),
    };
  }

  const adminClient = createSupabaseAdminClient();
  if (adminClient) {
    const { data: profile } = await adminClient
      .from("profiles")
      .select("status")
      .eq("id", user.id)
      .single();

    if (profile?.status === "suspended") {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Account is suspended." },
          { status: 403 }
        ),
      };
    }
  }

  return { ok: true, actor: { mode: "supabase", userId: user.id } };
}
