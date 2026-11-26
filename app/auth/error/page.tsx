import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Suspense } from "react";

const ERROR_MESSAGES: Record<string, string> = {
  auth_not_configured:
    "This application is not configured for sign-in yet. Ask the site administrator to set the Supabase environment variables.",
  token_expired:
    "This sign-in or password-reset link has expired. Request a fresh link and try again.",
  token_already_used:
    "This link has already been used. Sign in with your new password, or request a fresh link.",
  invalid_token:
    "This sign-in or password-reset link is invalid or has been tampered with.",
  missing_token:
    "This link is incomplete. Open the link from the latest email you received.",
};

async function ErrorContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const message = (params.error && ERROR_MESSAGES[params.error]) ||
    "We could not complete that request. Please try again or contact support.";

  return (
    <>
      <CardDescription>
        {message}
      </CardDescription>
      <Link
        href="/auth/login"
        className="mt-4 inline-block text-sm font-semibold text-primary underline underline-offset-4"
      >
        Back to sign in
      </Link>
    </>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">
                Sorry, something went wrong.
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Suspense>
                <ErrorContent searchParams={searchParams} />
              </Suspense>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
