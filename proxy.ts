import { updateSession } from "@/lib/supabase/proxy";
import { type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Skip API routes so they can return JSON errors instead of an HTML
     * login redirect. Also skip the root service worker: redirecting it to
     * /auth/login breaks registration and makes the app non-installable.
     * The extension rule covers the manifest, favicon, icons, robots.txt and
     * sitemap.xml, plus the static assets Next.js serves.
     */
    "/((?!api/|_next/static|_next/image|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
