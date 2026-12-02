"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { forwardRef } from "react";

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
    if (!siteKey) return null;

    return (
      <Turnstile
        ref={ref}
        siteKey={siteKey}
        className={className}
        options={{
          theme: "auto",
          size: "flexible",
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
