import { updateSession } from "@/lib/supabase/proxy";
import { type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Skip API routes so they can return JSON errors instead of an HTML
     * login redirect. Also skip the PWA manifest, service worker and other
     * public browser files: redirecting them to /auth/login makes the app
     * non-installable. Skip static assets, images, and the favicon too.
     */
    "/((?!api/|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
