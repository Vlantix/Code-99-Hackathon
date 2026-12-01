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
import { Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

function safeNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/dashboard";
  }
  return value;
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  console.error("Sign-in error:", message);
  if (/invalid login credentials/i.test(message)) {
    return "Incorrect email or password.";
  }
  if (/email not confirmed/i.test(message)) {
    return "Please confirm your email address before signing in.";
  }
  if (/too many requests/i.test(message)) {
    return "Too many sign-in attempts. Please wait a few minutes and try again.";
  }
  return "Unable to sign in right now. Please try again.";
}

export function LoginForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleLogin = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      router.push(safeNextPath(searchParams.get("next")));
      router.refresh();
    } catch (error: unknown) {
      setError(friendlyError(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="rounded-xl border-[#E5E5E5] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
        <CardHeader className="space-y-1.5 p-7 pb-5">
          <div className="mb-4 flex flex-col items-center">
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
              src="/brand-wordmark.png"
              alt="eSumbong"
              width={404}
              height={87}
              priority
              className="mt-1.5 h-6 w-auto dark:hidden"
            />
            <Image
              src="/brand-wordmark-reverse.png"
              alt=""
              aria-hidden
              width={404}
              height={87}
              priority
              className="mt-1.5 hidden h-6 w-auto dark:block"
            />
          </div>
          <CardTitle className="text-center text-[20px] font-semibold tracking-[-0.02em] text-[#0F172A]">
            Sign in
          </CardTitle>
          <CardDescription className="text-center text-[13px] text-[#71717A]">
            Use the email address on your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-7 pt-0">
          <form onSubmit={handleLogin}>
            <div className="flex flex-col gap-5">
              <div className="grid gap-1.5">
                <Label htmlFor="email" className="text-[12.5px] font-medium text-[#3F3F46]">
                  Email address
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 rounded-lg border-[#D4D4D4] bg-white text-[14px] shadow-none"
                />
              </div>
              <div className="grid gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-[12.5px] font-medium text-[#3F3F46]">
                    Password
                  </Label>
                  <Link
                    href="/auth/forgot-password"
                    className="text-[11.5px] text-[#71717A] underline-offset-4 transition-colors duration-150 hover:text-[#0F172A] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  name="current-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 rounded-lg border-[#D4D4D4] bg-white text-[14px] shadow-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[12.5px] font-medium text-[#B91C1C]"
                >
                  {error}
                </div>
              )}

              <Button
                type="submit"
                className="h-10 w-full rounded-lg bg-[#2563EB] text-[13.5px] font-medium text-white shadow-none transition-colors duration-150 hover:bg-[#1D4ED8]"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>
            </div>

            <div className="mt-5 text-center text-[12.5px] text-[#71717A]">
              New here?{" "}
              <Link
                href="/auth/sign-up"
                className="font-medium text-[#0F172A] underline underline-offset-4 transition-colors duration-150 hover:text-[#2563EB]"
              >
                Create an account
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
