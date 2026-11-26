import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

type AdminResult =
  | { error: NextResponse; userId?: undefined }
  | { error?: undefined; userId: string };

/** Verify the caller is signed in AND has the admin role before privileged work. */
export async function requireAdmin(request: NextRequest): Promise<AdminResult> {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return {
      error: NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: NextResponse.json(
        { error: "Sign in to manage staff accounts." },
        { status: 401 },
      ),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "admin") {
    return {
      error: NextResponse.json(
        { error: "Only administrators can manage staff accounts." },
        { status: 403 },
      ),
    };
  }

  return { userId: user.id };
}

export function isConfigError(message: string) {
  return (
    message.includes("SUPABASE_SERVICE_ROLE_KEY") ||
    message.includes("Supabase is not configured")
  );
}
