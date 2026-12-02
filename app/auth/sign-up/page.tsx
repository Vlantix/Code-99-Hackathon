import { SignUpForm } from "@/components/sign-up-form";
import { Check, FileText, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const points = [
  "Set your barangay once, and every report goes to that desk.",
  "Attach a photo and a pin so the issue is easy to find.",
  "Follow the status until the report is closed.",
];

export default function SignUpPage() {
  return (
    <div className="flex min-h-svh bg-[#FAFAFA]">
      {/* Left panel: brand authority, flat navy from the design system */}
      <div className="hidden flex-col justify-between border-r border-[#262626] bg-[#0F172A] p-12 text-white md:flex md:w-1/2">
        <Link
          href="/"
          aria-label="eSumbong home"
          className="auth-rise-in auth-in-1 flex w-fit max-w-full shrink-0 flex-col items-center"
        >
          <Image
            src="/brand-emblem.png"
            alt=""
            aria-hidden
            width={320}
            height={347}
            priority
            className="h-auto w-[clamp(112px,15vw,224px)]"
          />
          <Image
            src="/brand-wordmark-reverse-v2.png"
            alt="eSumbong"
            width={404}
            height={87}
            priority
            className="mt-6 h-auto w-[clamp(190px,26vw,392px)]"
          />
        </Link>

        <div className="auth-rise-in auth-in-2 mt-12 max-w-[380px]">
          <h1 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-white">
            File it once, with everything the barangay needs to act.
          </h1>
          <ul className="auth-rise-in auth-in-3 mt-7 space-y-3.5">
            {points.map((point) => (
              <li key={point} className="flex gap-3 text-[13px] leading-6 text-[#A1A1AA]">
                <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#52525B]" strokeWidth={1.5} />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="auth-rise-in auth-in-4 mt-auto flex items-center gap-5 pt-12 text-[11.5px] text-[#52525B]">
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
      <div className="flex flex-1 items-center justify-center p-6 md:p-10">
        <div className="auth-form-in w-full max-w-md">
          <SignUpForm />
          <p className="mt-6 text-center text-[11.5px] text-[#A1A1AA]">
            © 2026 eSumbong
          </p>
        </div>
      </div>
    </div>
  );
}
