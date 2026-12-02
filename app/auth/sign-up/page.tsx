import { SignUpForm } from "@/components/sign-up-form";
import { BrandLockup } from "@/components/brand-lockup";
import { Check, FileText, ShieldCheck } from "lucide-react";
import Link from "next/link";

const points = [
  "Set your barangay once, and every report goes to that desk.",
  "Attach a photo and a pin so the issue is easy to find.",
  "Follow the status until the report is closed.",
];

export default function SignUpPage() {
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
            File it once, with everything the barangay needs to act.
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
      <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto p-6 md:p-10">
        <div className="auth-form-in w-full max-w-md">
          <SignUpForm />
        </div>
      </div>
    </div>
  );
}
