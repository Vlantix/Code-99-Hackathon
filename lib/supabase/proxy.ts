import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./env";

/**
 * Never trust a caller-supplied redirect target. Only same-origin,
 * root-relative paths are allowed (no protocol-relative URLs or backslashes).
 */
function safeRedirectPath(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return null;
  }
  return value;
}

/** Preserve refreshed auth cookies when the proxy issues a redirect. */
function redirectWithCookies(url: URL, response: NextResponse) {
  const redirectResponse = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
  return redirectResponse;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const pathname = request.nextUrl.pathname;
  const isPublicRoute =
    pathname === "/" ||
    pathname.startsWith("/auth/") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml";

  let url: string;
  let publishableKey: string;
  try {
    ({ url, publishableKey } = getSupabaseEnv());
  } catch {
    // Without Supabase configuration no session can be verified. Fail closed
    // instead of silently leaving every protected route unguarded.
    if (isPublicRoute) return supabaseResponse;
    const errorUrl = request.nextUrl.clone();
    errorUrl.pathname = "/auth/error";
    errorUrl.search = "?error=auth_not_configured";
    return redirectWithCookies(errorUrl, supabaseResponse);
  }

  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  // getUser() verifies the token with the auth server (unlike getClaims(),
  // which only decodes the local JWT). This also refreshes expiring sessions.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isPublicRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/auth/login";
    loginUrl.search = "";
    const nextPath = safeRedirectPath(pathname + request.nextUrl.search);
    if (nextPath && nextPath !== "/") loginUrl.searchParams.set("next", nextPath);
    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  // Admin-created officials receive a temporary password. Force them to set a
  // personal one before they can reach any protected page (no email needed).
  if (
    user &&
    user.user_metadata?.must_change_password === true &&
    !pathname.startsWith("/auth/")
  ) {
    const passwordUrl = request.nextUrl.clone();
    passwordUrl.pathname = "/auth/update-password";
    passwordUrl.search = "";
    return redirectWithCookies(passwordUrl, supabaseResponse);
  }

  // A visitor who already holds a session should never be shown the sign-in
  // form (or the marketing page that offers "Log in") — that made a working
  // session look like it had been lost. Send them into the app instead.
  if (
    user &&
    (pathname === "/" || pathname === "/auth/login" || pathname === "/auth/sign-up")
  ) {
    const target = request.nextUrl.clone();
    target.pathname =
      safeRedirectPath(request.nextUrl.searchParams.get("next")) ?? "/dashboard";
    target.search = "";
    return redirectWithCookies(target, supabaseResponse);
  }

  // RLS is the real authorization boundary, but checking privileges here too
  // prevents unauthorized users from even loading the staff UI.
  if (
    user &&
    (pathname.startsWith("/government") || pathname.startsWith("/reports/submit"))
  ) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, barangay_id")
      .eq("id", user.id)
      .maybeSingle();

    const isStaff =
      profile?.role === "admin" ||
      (profile?.role === "barangay_official" && Boolean(profile.barangay_id));

    if (pathname.startsWith("/government") && !isStaff) {
      const dashboardUrl = request.nextUrl.clone();
      dashboardUrl.pathname = "/dashboard";
      dashboardUrl.search = "";
      return redirectWithCookies(dashboardUrl, supabaseResponse);
    }

    if (pathname.startsWith("/reports/submit") && profile?.role !== "citizen") {
      const governmentUrl = request.nextUrl.clone();
      governmentUrl.pathname = "/government";
      governmentUrl.search = "";
      return redirectWithCookies(governmentUrl, supabaseResponse);
    }
  }

  return supabaseResponse;
}
