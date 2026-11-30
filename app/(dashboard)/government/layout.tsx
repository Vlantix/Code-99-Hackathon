import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function GovernmentAccessGate({
  children,
}: {
  children: ReactNode;
}) {
  // This gate reads cookies, but the surrounding Suspense boundary may still
  // attempt a static shell. Opt the whole subtree into request-time rendering.
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login?next=/government");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not verify government portal access: ${error.message}`);
  }

  // Officials without a barangay are handled by the page (with a notice)
  // instead of redirecting, which previously caused a dashboard loop.
  if (!profile || profile.role === "citizen") {
    redirect("/dashboard");
  }

  return children;
}

export default function GovernmentLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <p className="p-8 text-sm text-muted-foreground">
          Verifying government portal access...
        </p>
      }
    >
      <GovernmentAccessGate>{children}</GovernmentAccessGate>
    </Suspense>
  );
}
