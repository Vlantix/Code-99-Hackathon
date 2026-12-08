import type { Metadata, Viewport } from "next";
import { Barlow_Semi_Condensed, Inter, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { PwaRegister } from "@/components/pwa-register";

// Prefer the configured public URL. Vercel publishes its deployment domains as
// env vars, so a preview or production build never advertises localhost in
// canonical, Open Graph or Twitter metadata.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : null) ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ??
  "http://localhost:3000";
const siteName = "eSumbong";
const siteDescription =
  "Connecting citizens with local government through AI-powered community reporting, complaint management, and transparent public service.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: `${siteName} — Community Reporting Platform`,
  description: siteDescription,
  applicationName: siteName,
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/icon-192.png",
    apple: "/apple-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: siteName,
  },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName,
    title: `${siteName} — Community Reporting Platform`,
    description: siteDescription,
    url: siteUrl,
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteName} — Community Reporting Platform`,
    description: siteDescription,
    images: ["/twitter-image.png"],
  },
};

// Mobile/PWA chrome: cover the notch on installed devices and tint the system
// bars with the shell colours instead of leaving them default white.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
};

const inter = Inter({
  variable: "--font-inter",
  display: "swap",
  subsets: ["latin"],
});

const barlowSemiCondensed = Barlow_Semi_Condensed({
  variable: "--font-barlow-semi-condensed",
  display: "swap",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  display: "swap",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${barlowSemiCondensed.variable} ${jetBrainsMono.variable} font-sans antialiased`}
      >
        {/* Capture the install prompt before React hydrates; Android may fire
            it while the page is still loading. The landing page's install strip
            and the dashboard's "Install app" button both read it from window. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'window.addEventListener("beforeinstallprompt",function(event){event.preventDefault();window.__esumbongInstallPrompt=event;});',
          }}
        />
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
          >
            Skip to content
          </a>
          <div id="main-content" tabIndex={-1} className="outline-none">
            {children}
          </div>
          <PwaRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
