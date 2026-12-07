"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { forwardRef, useEffect, useRef, useState } from "react";

type BotCheckProps = {
  /**
   * Called with the token once the challenge is solved, and with null when the
   * token expires or the widget fails, so the form never submits a stale token.
   */
  onToken: (token: string | null) => void;
};

// Turnstile's readable layout is 300x65. Phones give the auth card less than
// that, so the widget is rendered at full size and scaled down to fit:
// `size: "compact"` is only 150x140 and wraps the label over the Cloudflare
// branding, while `size: "flexible"` needs 300px and overflows the card.
const WIDGET_WIDTH = 300;
const WIDGET_HEIGHT = 65;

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
  function BotCheck({ onToken }, ref) {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    const containerRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    // Turnstile injects and then rewrites its own markup, so rendering it during
    // SSR and hydrating it produced a mismatch. Mount it client-side only.
    const [mounted, setMounted] = useState(false);

    useEffect(() => setMounted(true), []);

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const sync = () => {
        const width = container.clientWidth;
        if (width > 0) setScale(Math.min(1, width / WIDGET_WIDTH));
      };

      // Measure after layout rather than during the effect body, and re-measure
      // on both container and viewport resizes.
      const frame = window.requestAnimationFrame(sync);
      const observer = new ResizeObserver(sync);
      observer.observe(container);
      window.addEventListener("resize", sync);
      window.addEventListener("orientationchange", sync);

      return () => {
        window.cancelAnimationFrame(frame);
        observer.disconnect();
        window.removeEventListener("resize", sync);
        window.removeEventListener("orientationchange", sync);
      };
    }, []);

    if (!siteKey || !mounted) return null;

    return (
      <div
        ref={containerRef}
        style={{
          width: "100%",
          maxWidth: WIDGET_WIDTH,
          marginInline: "auto",
          overflow: "hidden",
          height: scale < 1 ? Math.ceil(WIDGET_HEIGHT * scale) : undefined,
        }}
      >
        <div
          style={{
            width: WIDGET_WIDTH,
            height: WIDGET_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <Turnstile
            ref={ref}
            siteKey={siteKey}
            options={{
              theme: "auto",
              size: "normal",
              language: "en",
              retry: "auto",
            }}
            onSuccess={(token) => onToken(token)}
            onExpire={() => onToken(null)}
            onError={() => onToken(null)}
          />
        </div>
      </div>
    );
  },
);
