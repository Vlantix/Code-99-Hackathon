import { createClient } from "@/lib/supabase/server";
import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";

/** Only allow same-origin, root-relative redirect targets. */
function safeNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/dashboard";
  }
  return value;
}

/** Map provider errors to stable codes; never echo raw error text into a URL. */
function toErrorCode(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/expired|invalid/i.test(message)) return "token_expired";
  if (/already|used/i.test(message)) return "token_already_used";
  return "invalid_token";
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (token_hash && type) {
    const supabase = await createClient();

    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });
    if (!error) {
      redirect(safeNextPath(searchParams.get("next")));
    }
    redirect(`/auth/error?error=${toErrorCode(error)}`);
  }

  redirect("/auth/error?error=missing_token");
}
