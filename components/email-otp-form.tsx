"use client";

import { BotCheck } from "@/components/bot-check";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { Loader2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const RESEND_COOLDOWN_SECONDS = 60;

/** Strip everything but digits so a pasted code still lands as 6 characters. */
function digitsOnly(value: string) {
  // Supabase OTP length is configurable (6-10 digits; recent projects default to 8).
  return value.replace(/\D/g, "").slice(0, 10);
}

function friendlyOtpError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  console.error("OTP error:", message);
  if (/expired/i.test(message)) {
    return "That code has expired. Request a new one below.";
  }
  if (/invalid|incorrect|token has expired or is invalid/i.test(message)) {
    return "That code is not right. Check the email and try again.";
  }
  if (/too many requests|rate limit/i.test(message)) {
    return "Too many attempts. Wait a minute before trying again.";
  }
  return "We could not verify that code. Please try again.";
}

type EmailOtpFormProps = {
  email: string;
  /** "brand" matches the gradient card on sign-up, "plain" the sign-in card. */
  tone?: "plain" | "brand";
  /** Where to go once the address is verified. */
  nextPath?: string;
  /** Return to the details form (sign-up) or the password form (sign-in). */
  onBack?: () => void;
};

/**
 * Step 2 of registration, shared by both entry points: the six-digit code from
 * the "Confirm signup" email template, verified with `verifyOtp`.
 */
export function EmailOtpForm({
  email,
  tone = "plain",
  nextPath = "/dashboard",
  onBack,
}: EmailOtpFormProps) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [showBotCheck, setShowBotCheck] = useState(false);
  const widget = useRef<TurnstileInstance | undefined>(null);
  const router = useRouter();

  // A code was just sent by the form that mounted this view, so the resend
  // button starts on cooldown rather than inviting a second email immediately.
  useEffect(() => {
    const id = window.setInterval(() => {
      setCooldown((seconds) => (seconds > 0 ? seconds - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const sendResend = async (token: string | null) => {
    setIsResending(true);
    setError(null);
    setNotice(null);

    const supabase = createClient();
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email,
      ...(token ? { options: { captchaToken: token } } : {}),
    });

    // The token has been redeemed either way, so the widget needs a fresh one.
    widget.current?.reset();
    setCaptchaToken(null);
    setShowBotCheck(false);
    setIsResending(false);

    if (resendError) {
      setError(friendlyOtpError(resendError));
      return;
    }

    setCooldown(RESEND_COOLDOWN_SECONDS);
    setNotice(`A new code is on its way to ${email}.`);
  };

  const handleResend = () => {
    if (cooldown > 0 || isResending) return;
    if (captchaToken) {
      void sendResend(captchaToken);
      return;
    }
    // Resending is captcha-protected too, so reveal the widget and send as soon
    // as it hands back a token.
    setShowBotCheck(true);
  };

  const handleCaptchaToken = (token: string | null) => {
    setCaptchaToken(token);
    if (token && showBotCheck) void sendResend(token);
  };

  const handleVerify = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (code.length < 6 || code.length > 10) {
      setError("Enter the code from the email (6-10 digits).");
      return;
    }

    setIsVerifying(true);
    setError(null);
    setNotice(null);

    const supabase = createClient();
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "signup",
    });

    if (verifyError) {
      setError(friendlyOtpError(verifyError));
      setIsVerifying(false);
      return;
    }

    // Verification creates the session; refresh so server components see it.
    router.push(nextPath);
    router.refresh();
  };

  const isBrand = tone === "brand";

  return (
    <div className="flex flex-col gap-6">
      <div
        className={cn(
          "rounded-xl",
          isBrand
            ? "relative overflow-hidden border border-border/60 bg-card text-card-foreground shadow-xl shadow-primary/10"
            : "border-[#E5E5E5] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]",
        )}
      >
        {isBrand && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-400"
          />
        )}

        <div className="flex flex-col items-center gap-1.5 px-7 pb-5 pt-7 text-center">
          <Image
            src="/brand-emblem.png"
            alt=""
            aria-hidden
            width={320}
            height={347}
            priority
            className="h-12 w-auto"
          />
          <Image
            src="/brand-wordmark-v2.png"
            alt="eSumbong"
            width={404}
            height={87}
            priority
            className="mt-1.5 h-6 w-auto dark:hidden"
          />
          <Image
            src="/brand-wordmark-reverse-v2.png"
            alt=""
            aria-hidden
            width={404}
            height={87}
            priority
            className="mt-1.5 hidden h-6 w-auto dark:block"
          />
          <h1 className="mt-3 text-[20px] font-semibold tracking-[-0.02em] text-[#0F172A] dark:text-foreground">
            Check your email
          </h1>
          <p className="text-[13px] leading-6 text-[#71717A] dark:text-muted-foreground">
            Enter the code we sent to{" "}
            <span className="font-medium text-[#3F3F46] dark:text-foreground">{email}</span>.
          </p>
        </div>

        <div className="px-7 pb-7">
          <form onSubmit={handleVerify} className="flex flex-col gap-5">
            <div className="grid gap-1.5">
              <Label
                htmlFor="otp-code"
                className="text-center text-[12.5px] font-medium text-[#3F3F46] dark:text-foreground"
              >
                Verification code
              </Label>
              <Input
                id="otp-code"
                name="otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={10}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(digitsOnly(e.target.value))}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "otp-error" : undefined}
                className="h-12 rounded-lg border-[#D4D4D4] bg-white text-center font-mono text-[22px] tracking-[0.4em] text-[#0F172A] shadow-none placeholder:text-[#D4D4D4] dark:border-input dark:bg-background dark:text-foreground"
              />
            </div>

            {error && (
              <div
                id="otp-error"
                role="alert"
                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[12.5px] font-medium text-[#B91C1C] dark:border-destructive/30 dark:bg-destructive/10 dark:text-destructive"
              >
                {error}
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2.5 text-[12.5px] font-medium text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400"
              >
                {notice}
              </div>
            )}

            <Button
              type="submit"
              disabled={isVerifying || code.length < 6 || code.length > 10}
              className={cn(
                "w-full",
                isBrand
                  ? "h-11 bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-900/20 transition-all duration-300 hover:from-blue-700 hover:to-indigo-700"
                  : "h-10 rounded-lg bg-[#2563EB] text-[13.5px] font-medium text-white shadow-none transition-colors duration-150 hover:bg-[#1D4ED8]",
              )}
            >
              {isVerifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying
                </>
              ) : (
                "Verify email"
              )}
            </Button>
          </form>

          <div className="mt-5 flex flex-col items-center gap-3 text-center text-[12.5px] text-[#71717A] dark:text-muted-foreground">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span>Didn&apos;t get the code?</span>
              <button
                type="button"
                onClick={handleResend}
                disabled={cooldown > 0 || isResending}
                className="font-medium text-[#0F172A] underline underline-offset-4 transition-colors duration-150 hover:text-[#2563EB] disabled:text-[#A1A1AA] disabled:no-underline dark:text-foreground dark:disabled:text-muted-foreground"
              >
                {isResending
                  ? "Sending…"
                  : cooldown > 0
                    ? `Resend code in ${cooldown}s`
                    : "Resend code"}
              </button>
            </div>

            {showBotCheck && (
              <BotCheck ref={widget} onToken={handleCaptchaToken} className="flex justify-center" />
            )}

            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="text-[#71717A] underline-offset-4 transition-colors duration-150 hover:text-[#0F172A] hover:underline dark:text-muted-foreground dark:hover:text-foreground"
              >
                Use a different email
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
