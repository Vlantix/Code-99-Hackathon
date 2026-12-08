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
import { BrandLockup } from "@/components/brand-lockup";
import { Loader2, MapPin } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { MAX_BARANGAY_MATCH_KM, nearestOption } from "@/lib/geo";
import {
  SignupLocationPicker,
  type SignupLocation,
} from "@/components/signup-location-picker";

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
  const [phoneNumber, setPhoneNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [registrationConsent, setRegistrationConsent] = useState(false);
  const [barangays, setBarangays] = useState<BarangayChoice[]>([]);
  const [selectedBarangayId, setSelectedBarangayId] = useState("");
  const [signupLocation, setSignupLocation] = useState<SignupLocation | null>(
    null,
  );
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [otpEmail, setOtpEmail] = useState<string | null>(null);
  const widget = useRef<TurnstileInstance | undefined>(null);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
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

  /** Match a picked point to an active barangay and select it in the list. */
  const resolveBarangay = async (point: {
    latitude: number;
    longitude: number;
  }) => {
    setLocationNote(null);

    try {
      const response = await fetch("/api/barangays/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(point),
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
      const nearest = nearestOption(point, barangays);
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
    } catch {
      setLocationNote(
        "Could not match that spot to a barangay. Choose from the list.",
      );
    }
  };

  /** A picked point sets both the sign-up coordinates and the barangay. */
  const handleLocationChange = (next: SignupLocation) => {
    setSignupLocation(next);
    void resolveBarangay({
      latitude: next.latitude,
      longitude: next.longitude,
    });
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
    if (!/^\+?63\d{10}$|^09\d{9}$/.test(phoneNumber.replace(/[\s()-]/g, ""))) {
      setError("Enter a valid Philippine mobile number, such as 09XXXXXXXXX.");
      return;
    }
    if (!dateOfBirth || dateOfBirth >= new Date().toISOString().slice(0, 10)) {
      setError("Enter a valid date of birth in the past.");
      return;
    }
    if (!signupLocation) {
      setError("Choose your location on the map or use your device location.");
      return;
    }
    if (!registrationConsent) {
      setError("Please consent to storing your registration details.");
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
            phone_number: phoneNumber.replace(/[\s()-]/g, ""),
            date_of_birth: dateOfBirth,
            registration_identity_consent: true,
            verification_tier: 1,
            ...(selectedBarangayId ? { barangay_id: selectedBarangayId } : {}),
            location_latitude: signupLocation.latitude,
            location_longitude: signupLocation.longitude,
            location_accuracy_meters: signupLocation.accuracyMeters,
            location_source: signupLocation.source,
          },
          emailRedirectTo: `${origin}/auth/confirm?next=/identity`,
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
        router.push("/identity");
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
        nextPath="/identity"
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
          <div className="mb-5 flex justify-center">
            <BrandLockup tone="adaptive" size="auth" orientation="vertical" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Create an account</CardTitle>
          <CardDescription>
            Create your account, then submit a photo ID for administrator review.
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

            <div className="grid gap-2">
              <Label htmlFor="phone-number">Philippine mobile number</Label>
              <Input
                id="phone-number"
                name="tel"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                placeholder="09XXXXXXXXX"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="h-10"
              />
              <p className="text-xs text-muted-foreground">
                Saved with your private identity verification details.
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="date-of-birth">Date of birth</Label>
              <Input
                id="date-of-birth"
                name="bday"
                type="date"
                autoComplete="bday"
                required
                max={new Date().toISOString().slice(0, 10)}
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="h-10"
              />
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">
              <input
                type="checkbox"
                required
                className="mt-0.5 h-4 w-4 accent-blue-600"
                checked={registrationConsent}
                onChange={(event) => setRegistrationConsent(event.target.checked)}
              />
              <span>
                I agree to store my name, mobile number, and date of birth for
                account identity verification. I can review these details before
                submitting my ID and selfie.
              </span>
            </label>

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
              <SignupLocationPicker
                value={signupLocation}
                onChange={handleLocationChange}
              />
              <p className="text-xs text-muted-foreground">
                {locationNote ??
                  "Your barangay decides which desk handles your reports. You can change it later from your dashboard."}
              </p>
            </div>

            <BotCheck ref={widget} onToken={setCaptchaToken} />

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
    </div>
  );
}
