import type { NextConfig } from "next";

// Allow the app to talk to the configured Supabase project (REST, Realtime,
// Storage and Auth all run on the project origin).
const configuredSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
let supabaseOrigin = "https://*.supabase.co";
try {
  if (configuredSupabaseUrl) {
    supabaseOrigin = new URL(configuredSupabaseUrl).origin;
  }
} catch {
  // Keep the safe wildcard fallback if the configured value is malformed.
}

const connectSources = ["'self'", supabaseOrigin];
if (supabaseOrigin.startsWith("https://")) {
  connectSources.push(supabaseOrigin.replace("https://", "wss://"));
}
if (supabaseOrigin.includes("supabase.co")) {
  connectSources.push("wss://*.supabase.co");
}

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    // Next.js uses inline bootstrap scripts and runtime styles, so
    // 'unsafe-inline'/'unsafe-eval' are required without a nonce pipeline.
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      `connect-src ${connectSources.join(" ")}`,
    ].join("; "),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

if (process.env.NODE_ENV === "production") {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  });
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
