import { LoginForm } from "@/components/login-form";
import { BrandLockup } from "@/components/brand-lockup";
import { Check, FileText, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

const points = [
  "Reports are categorised and routed automatically.",
  "Your barangay desk sees the photo, the pin and the history.",
  "Every update stays attached to the report you filed.",
];

export default function LoginPage() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  return (
    <div className="flex h-dvh overflow-hidden bg-[#FAFAFA]">
      {/* Left panel: brand authority, flat navy from the design system */}
      <div className="hidden flex-col justify-center border-r border-[#262626] bg-[#0F172A] px-12 py-12 text-white md:flex md:w-1/2">
        <Link
          href="/"
          aria-label="eSumbong home"
          className="auth-rise-in auth-in-1 mb-10 flex w-fit max-w-full shrink-0 items-center"
        >
          <BrandLockup tone="dark" size="display" />
        </Link>

        <div className="auth-rise-in auth-in-2 max-w-[470px]">
          <h1 className="text-[30px] font-semibold leading-[1.18] tracking-[-0.025em] text-white">
            One place to report a problem, and one place to see what happened to it.
          </h1>
          <ul className="auth-rise-in auth-in-3 mt-7 space-y-4">
            {points.map((point) => (
              <li key={point} className="flex gap-3 text-[14px] leading-7 text-[#A1A1AA]">
                <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#52525B]" strokeWidth={1.5} />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="auth-rise-in auth-in-4 mt-10 flex items-center gap-5 text-[11.5px] text-[#52525B]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
            Private by default
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
            Every report on record
          </span>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto p-4 sm:p-6 md:p-10 md:pt-[104px]">
        <div className="auth-form-in w-full max-w-[420px]">
          <Suspense fallback={<div className="h-96 rounded-xl border border-[#E5E5E5] bg-white" />}>
            <LoginForm
              supabaseUrl={supabaseUrl}
              supabasePublishableKey={supabasePublishableKey}
            />
          </Suspense>
          <p className="mt-6 text-center text-[12.5px] text-[#A1A1AA]">
            © 2026 eSumbong
          </p>
        </div>
      </div>
    </div>
  );
}
