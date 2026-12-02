"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { forwardRef, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type BotCheckProps = {
  /**
   * Called with the token once the challenge is solved, and with null when the
   * token expires or the widget fails, so the form never submits a stale token.
   */
  onToken: (token: string | null) => void;
  className?: string;
};

/**
 * Supabase Auth enforces CAPTCHA on sign-up, sign-in and resend once it is
 * enabled in the dashboard, so each of those screens needs its own widget: a
 * Turnstile token can only be redeemed once.
 *
 * Without a configured site key the widget renders nothing and the forms send
 * no `captchaToken`, which keeps local development working against a project
 * that has CAPTCHA switched off.
 */
export const BotCheck = forwardRef<TurnstileInstance | undefined, BotCheckProps>(
  function BotCheck({ onToken, className }, ref) {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    // Turnstile's flexible widget is at least 300px wide, which is wider than
    // the form card on a phone. Use the compact widget there instead.
    const [widgetSize, setWidgetSize] = useState<"flexible" | "compact">(
      "flexible",
    );

    useEffect(() => {
      const query = window.matchMedia("(max-width: 479px)");
      const sync = () => setWidgetSize(query.matches ? "compact" : "flexible");
      sync();
      query.addEventListener("change", sync);
      return () => query.removeEventListener("change", sync);
    }, []);

    if (!siteKey) return null;

    return (
      <Turnstile
        key={widgetSize}
        ref={ref}
        siteKey={siteKey}
        className={cn("w-full max-w-full", className)}
        options={{
          theme: "auto",
          size: widgetSize,
          language: "en",
          retry: "auto",
        }}
        onSuccess={(token) => onToken(token)}
        onExpire={() => onToken(null)}
        onError={() => onToken(null)}
      />
    );
  },
);
