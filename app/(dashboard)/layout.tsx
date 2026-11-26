"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, MapPin } from "lucide-react";
import { CivicSidebar } from "@/components/civic-sidebar";
import { createClient } from "@/lib/supabase/client";
import type { UserRole } from "@/lib/types";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <DashboardLayoutContent>{children}</DashboardLayoutContent>
    </Suspense>
  );
}

function DashboardLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [roleResult, setRoleResult] = useState<{
    path: string;
    role: UserRole | null;
    email: string | null;
    notice: string | null;
  } | null>(null);

  // A role loaded for a previous route is not valid for the current one.
  // Deriving it during render avoids resetting state inside an effect.
  const currentResult = roleResult?.path === pathname ? roleResult : null;
  const role = currentResult?.role ?? null;
  const roleLoadNotice = currentResult?.notice ?? null;

  useEffect(() => {
    if (pathname === "/dashboard") return;
    let active = true;

    const loadRole = async () => {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }
      if (!user) {
        if (active) {
          setRoleResult({
            path: pathname,
            role: "citizen",
            email: null,
            notice: null,
          });
        }
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        throw profileError;
      }
      if (!active) return;
      if (!profile) {
        setRoleResult({
          path: pathname,
          role: null,
          email: user.email ?? null,
          notice:
            "Your account profile is missing. Staff navigation is disabled until an administrator repairs the profile.",
        });
        return;
      }

      setRoleResult({
        path: pathname,
        role: profile.role,
        email: user.email ?? null,
        notice: null,
      });
    };

    void loadRole().catch((error: unknown) => {
      console.error("Could not load the signed-in user's role:", error);
      if (active) {
        setRoleResult({
          path: pathname,
          role: null,
          email: null,
          notice:
            "We could not verify your account role. Staff navigation is hidden until permissions can be loaded.",
        });
      }
    });

    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (
      pathname === "/reports/submit" &&
      role !== null &&
      role !== "citizen"
    ) {
      router.replace("/government");
    }
  }, [pathname, role, router]);

  if (pathname === "/dashboard") {
    return <>{children}</>;
  }

  const pageTitle =
    pathname.startsWith("/government/review")
      ? "Report review"
      : pathname.startsWith("/government")
        ? "Government response"
        : pathname.startsWith("/reports/submit")
          ? "Submit a sumbong"
          : pathname.startsWith("/reports")
            ? "Community reports"
            : pathname.startsWith("/community")
              ? "Community feed"
              : pathname.startsWith("/notifications")
                ? "Neighbor alerts"
                : pathname.startsWith("/announcements")
                  ? "Official updates"
                  : pathname.startsWith("/map")
                    ? "Barangay services"
                    : "CivicLink";

  return (
    <div
      id="civic-app-shell"
      className="light min-h-dvh bg-slate-50 text-slate-900 lg:grid lg:grid-cols-[180px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)] 2xl:grid-cols-[240px_minmax(0,1fr)]"
    >
      <CivicSidebar role={role} userEmail={currentResult?.email ?? null} />
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex min-h-[62px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                <MapPin className="h-3 w-3 text-blue-600" />
                Brgy. Jaro Hall (Iloilo)
                <span className="text-slate-300">·</span>
                Resident services
              </p>
              <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900">
                {pageTitle}
              </h1>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
            >
              Community dashboard
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>
        {roleLoadNotice && pathname !== "/reports/submit" && (
          <div
            role="alert"
            className="mx-4 mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900 sm:mx-6 lg:mx-8"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p>{roleLoadNotice}</p>
          </div>
        )}
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1500px] animate-fade-in">
            {pathname === "/reports/submit" && role !== "citizen" ? (
              <div
                role={roleLoadNotice ? "alert" : "status"}
                className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              >
                {roleLoadNotice ??
                  (role === null
                    ? "Verifying your account permissions..."
                    : "Only citizen accounts can submit a sumbong. Redirecting to the government dashboard...")}
              </div>
            ) : (
              children
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
