import type { NextRequest } from "next/server";

/**
 * Reject cross-site state changes by comparing the Origin header with the Host
 * the request actually arrived on.
 *
 * `request.nextUrl.origin` cannot be used here: it is derived from the server's
 * configured origin, so a browser on http://127.0.0.1:3000 was compared against
 * http://localhost:3000 and every admin POST was rejected as a foreign origin.
 */
export function isSameOriginRequest(request: NextRequest) {
  const origin = request.headers.get("origin");
  // Same-origin GETs and server-to-server calls omit Origin; there is nothing
  // to compare, and no browser-driven cross-site request can omit it.
  if (!origin) return true;

  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = (forwardedHost ?? request.headers.get("host") ?? "")
    .split(",")[0]
    .trim();
  if (!host) return false;

  try {
    const originUrl = new URL(origin);
    // Compare hosts only: TLS normally terminates at a proxy, so the request
    // may be plain HTTP internally while the browser used HTTPS.
    return originUrl.host === host;
  } catch {
    return false;
  }
}
