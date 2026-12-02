"use client";

import { BotCheck } from "@/components/bot-check";
import { EmailOtpForm } from "@/components/email-otp-form";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, LocateFixed, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { MAX_BARANGAY_MATCH_KM, nearestOption } from "@/lib/geo";
import { useLocationPrompt } from "@/components/location-dialog";

type BarangayChoice = {
  id: string;
  name: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
};

function barangayLabel(barangay: BarangayChoice) {
  // Stored names often already start with "Barangay", so avoid "Brgy. Barangay".
  const name = barangay.name
    .replace(/^(barangays?|baranggays?|brgy\.?|bgy\.?)\s+/i, "")
    .trim();
  return barangay.city ? `Brgy. ${name} (${barangay.city})` : `Brgy. ${name}`;
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  console.error("Sign-up error:", message);
  if (/already registered|already exists/i.test(message)) {
    return "An account with that email already exists. Try signing in instead.";
  }
  if (/too many requests/i.test(message)) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (/captcha/i.test(message)) {
    return "The bot check did not pass. Complete it again and retry.";
  }
  if (/password/i.test(message)) {
    return "Choose a stronger password with at least 8 characters.";
  }
  return "Unable to create your account right now. Please try again.";
}

export function SignUpForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [barangays, setBarangays] = useState<BarangayChoice[]>([]);
  const [selectedBarangayId, setSelectedBarangayId] = useState("");
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [otpEmail, setOtpEmail] = useState<string | null>(null);
  const widget = useRef<TurnstileInstance | undefined>(null);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const location = useLocationPrompt();
  const router = useRouter();

  // Sign-up has no session yet, so the picker comes from a public endpoint that
  // returns active barangays with the coordinates "Use my location" matches.
  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const response = await fetch("/api/barangays/public", {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          barangays?: BarangayChoice[];
        };
        if (!active) return;
        if (response.ok && payload.barangays) {
          setBarangays(payload.barangays);
        }
      } catch {
        if (active) setBarangays([]);
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  const detectBarangay = async () => {
    setLocationNote(null);

    setLocating(true);
    try {
      const position = await location.requestLocation();
      if (!position || position.latitude === null || position.longitude === null) {
        return;
      }

      const response = await fetch("/api/barangays/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(position),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        barangay?: { id: string; name: string; city: string | null };
        distanceKm?: number | null;
        error?: string;
      };

      if (response.ok && payload.barangay) {
        const found = payload.barangay;
        setBarangays((current) =>
          current.some((item) => item.id === found.id)
            ? current
            : [
                ...current,
                {
                  id: found.id,
                  name: found.name,
                  city: found.city,
                  latitude: null,
                  longitude: null,
                },
              ],
        );
        setSelectedBarangayId(found.id);
        setLocationNote(
          `Detected: ${found.name}${found.city ? `, ${found.city}` : ""}${
            typeof payload.distanceKm === "number"
              ? ` · ${payload.distanceKm.toFixed(1)} km away`
              : ""
          }`,
        );
        return;
      }

      // Without a server answer, match against the pins this page already has.
      const nearest = nearestOption(position, barangays);
      if (!nearest) {
        setLocationNote("Could not match your location. Choose from the list.");
        return;
      }
      if (nearest.km > MAX_BARANGAY_MATCH_KM) {
        // The closest configured barangay is too far away to be yours: leave the
        // choice open rather than signing the resident up in the wrong barangay.
        setLocationNote(
          `The closest configured barangay is ${nearest.option.name} · ${nearest.km.toFixed(
            0,
          )} km away, so it was not selected. Choose your own barangay from the list.`,
        );
        return;
      }
      setSelectedBarangayId(nearest.option.id);
      setLocationNote(
        `Nearest: ${barangayLabel(nearest.option)} · ${nearest.km.toFixed(1)} km away`,
      );
    } catch (locationError) {
      setLocationNote(
        locationError instanceof Error
          ? locationError.message
          : "Could not read your location. Choose from the list.",
      );
    } finally {
      setLocating(false);
    }
  };

  /** A Turnstile token is single-use, so every attempt needs a fresh one. */
  const resetBotCheck = () => {
    widget.current?.reset();
    setCaptchaToken(null);
  };

  const handleSignUp = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if (siteKey && !captchaToken) {
      setError("Please complete the bot check first.");
      return;
    }

    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          ...(captchaToken ? { captchaToken } : {}),
          data: {
            full_name: name,
            verification_tier: 1,
            ...(selectedBarangayId ? { barangay_id: selectedBarangayId } : {}),
          },
          emailRedirectTo: `${origin}/auth/confirm`,
        },
      });

      if (error) throw error;

      // Supabase answers an already-registered address with a user that has no
      // identities, so no code will arrive: send them to sign in instead.
      if (data.user && data.user.identities?.length === 0) {
        setError("An account with that email already exists. Try signing in instead.");
        resetBotCheck();
        return;
      }

      // With email confirmation switched off a session comes back right away.
      if (data.session) {
        router.push("/dashboard");
        router.refresh();
        return;
      }

      setOtpEmail(email);
    } catch (error: unknown) {
      setError(friendlyError(error));
      resetBotCheck();
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2: the 6-digit code from the "Confirm signup" template.
  if (otpEmail) {
    return (
      <EmailOtpForm
        email={otpEmail}
        tone="brand"
        onBack={() => setOtpEmail(null)}
      />
    );
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="relative overflow-hidden border-border/60 shadow-xl shadow-primary/10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-400"
        />
        <CardHeader className="auth-rise auth-d2 text-center space-y-2 pb-6">
          <div className="mb-2 flex flex-col items-center">
            <Image
              src="/brand-emblem.png"
              alt=""
              aria-hidden
              width={320}
              height={347}
              priority
              className="h-14 w-auto"
            />
            <Image
              src="/brand-wordmark-v2.png"
              alt="eSumbong"
              width={404}
              height={87}
              priority
              className="mt-1.5 h-7 w-auto dark:hidden"
            />
            <Image
              src="/brand-wordmark-reverse-v2.png"
              alt=""
              aria-hidden
              width={404}
              height={87}
              priority
              className="mt-1.5 hidden h-7 w-auto dark:block"
            />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Create an account</CardTitle>
          <CardDescription>
            Join your community to report issues and track civic progress
          </CardDescription>
        </CardHeader>
        <CardContent className="auth-rise auth-d3">
          <form onSubmit={handleSignUp} className="space-y-5">
            {/* Full Name */}
            <div className="grid gap-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Juan Dela Cruz"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10"
              />
            </div>

            {/* Email */}
            <div className="grid gap-2">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="juan@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10"
              />
            </div>

            {/* Password */}
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="new-password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby="password-hint"
                className="h-10"
              />
              <p id="password-hint" className="text-xs text-muted-foreground">
                Use at least 8 characters with a mix of letters, numbers, and symbols.
              </p>
            </div>

            {/* Confirm password */}
            <div className="grid gap-2">
              <Label htmlFor="confirm-password">Confirm password</Label>
              <Input
                id="confirm-password"
                name="confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat your password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-invalid={Boolean(error && password !== confirmPassword)}
                className="h-10"
              />
            </div>

            {/* Barangay / Location */}
            <div className="grid gap-2">
              <Label htmlFor="barangay" className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Your barangay</span>
              </Label>
              <div className="flex gap-2">
                <select
                  id="barangay"
                  name="barangay"
                  value={selectedBarangayId}
                  onChange={(e) => setSelectedBarangayId(e.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">Choose your barangay...</option>
                  {barangays.map((barangay) => (
                    <option key={barangay.id} value={barangay.id}>
                      {barangayLabel(barangay)}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void detectBarangay()}
                  disabled={locating}
                  className="h-10 shrink-0 gap-1.5 px-3 text-xs"
                >
                  {locating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="h-3.5 w-3.5" />
                  )}
                  Use my location
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {locationNote ??
                  "This decides which barangay desk handles your reports. You can change it later from your dashboard."}
              </p>
            </div>

            <BotCheck ref={widget} onToken={setCaptchaToken} className="flex justify-center" />

            {error && (
              <div role="alert" className="animate-slide-down rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive font-medium">
                {error}
              </div>
            )}

            <Button
              type="submit"
              className="group relative h-11 w-full overflow-hidden bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-900/20 transition-all duration-300 hover:from-blue-700 hover:to-indigo-700 hover:shadow-blue-900/30 active:scale-[0.99]"
              disabled={isLoading}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-white/25 blur-md transition-transform duration-700 ease-out group-hover:translate-x-[460%]"
              />
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating account…
                </>
              ) : (
                "Sign Up"
              )}
            </Button>

            <div className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="/auth/login"
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline underline-offset-4"
              >
                Sign in
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>

      {location.locationDialog}
    </div>
  );
}
