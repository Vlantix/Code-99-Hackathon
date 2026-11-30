"use client";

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
import { Loader2, LocateFixed, MapPin, Shield } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getBrowserPosition, nearestOption } from "@/lib/geo";

type BarangayChoice = {
  id: string;
  name: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
};

function barangayLabel(barangay: BarangayChoice) {
  return barangay.city
    ? `Brgy. ${barangay.name} (${barangay.city})`
    : `Brgy. ${barangay.name}`;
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
  const router = useRouter();

  // Active barangays are readable anonymously so sign-up can offer a picker.
  useEffect(() => {
    let active = true;
    const supabase = createClient();

    void supabase
      .from("barangays")
      .select("id, name, city")
      .eq("is_active", true)
      .order("name")
      .then(
        ({ data }) => {
          // Coordinates are optional; sign-up only needs the list to choose from.
          if (active) {
            setBarangays(
              (data ?? []).map((barangay) => ({
                ...barangay,
                latitude: null,
                longitude: null,
              })),
            );
          }
        },
        () => {
          if (active) setBarangays([]);
        },
      );

    return () => {
      active = false;
    };
  }, []);

  const detectBarangay = async () => {
    setLocationNote(null);
    if (!barangays.some((item) => item.latitude !== null)) {
      setLocationNote(
        "No barangay has map coordinates yet. Choose yours from the list.",
      );
      return;
    }

    setLocating(true);
    try {
      const position = await getBrowserPosition();
      const nearest = nearestOption(position, barangays);
      if (!nearest) {
        setLocationNote("Could not match your location. Choose from the list.");
        return;
      }
      setSelectedBarangayId(nearest.option.id);
      setLocationNote(
        `Nearest: ${barangayLabel(nearest.option)} · ${nearest.km.toFixed(1)} km away`,
      );
    } catch {
      setLocationNote("Could not read your location. Choose from the list.");
    } finally {
      setLocating(false);
    }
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

    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            ...(selectedBarangayId ? { barangay_id: selectedBarangayId } : {}),
          },
          emailRedirectTo: `${origin}/auth/confirm`,
        },
      });

      if (error) throw error;
      router.push("/auth/sign-up-success");
    } catch (error: unknown) {
      setError(friendlyError(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="shadow-lg border-border/60">
        <CardHeader className="text-center space-y-2 pb-6">
          <div className="flex justify-center mb-1">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20">
              <Shield className="h-6 w-6" />
            </div>
          </div>
          <div className="text-xs uppercase tracking-widest font-bold text-blue-600 dark:text-blue-400">
            CIVICLINK AI
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Create an account</CardTitle>
          <CardDescription>
            Join your community to report issues and track civic progress
          </CardDescription>
        </CardHeader>
        <CardContent>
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

            {error && (
              <div role="alert" className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive font-medium">
                {error}
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-10 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow"
              disabled={isLoading}
            >
              {isLoading ? "Creating account..." : "Sign Up"}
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
