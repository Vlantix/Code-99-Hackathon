import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="w-full border-t border-border/60 bg-card/60 backdrop-blur-sm text-card-foreground">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Info */}
          <div className="md:col-span-2 space-y-3">
            <Link href="/" className="flex items-center gap-2.5 w-fit" aria-label="eSUMBONG">
              <Image
                src="/esumbong-logo.png"
                alt="eSUMBONG"
                width={96}
                height={94}
                className="h-11 w-auto dark:hidden"
              />
              <Image
                src="/esumbong-logo-reverse.png"
                alt=""
                aria-hidden
                width={96}
                height={94}
                className="hidden h-11 w-auto dark:block"
              />
            </Link>
            <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
              Connecting citizens with local government through AI. Transforming
              civic incident reporting into actionable, transparent municipal
              solutions.
            </p>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/50">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Powered by AI</span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Platform
            </h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link
                  href="/dashboard"
                  className="hover:text-foreground transition-colors"
                >
                  Dashboard
                </Link>
              </li>
              <li>
                <Link
                  href="/reports"
                  className="hover:text-foreground transition-colors"
                >
                  Reports &amp; Incidents
                </Link>
              </li>
              <li>
                <Link
                  href="/community"
                  className="hover:text-foreground transition-colors"
                >
                  Community Feed
                </Link>
              </li>
              <li>
                <Link
                  href="/map"
                  className="hover:text-foreground transition-colors"
                >
                  Incident Map
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Info */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Company &amp; Legal
            </h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link
                  href="/about"
                  className="hover:text-foreground transition-colors"
                >
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="hover:text-foreground transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="hover:text-foreground transition-colors"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="hover:text-foreground transition-colors"
                >
                  Contact
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 pt-6 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <p>&copy; 2026 CIVICLINK AI. All rights reserved.</p>
          <div className="flex items-center gap-1">
            <span>Built for community engagement &amp; public trust.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
