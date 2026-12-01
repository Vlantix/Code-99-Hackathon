import { LoginForm } from "@/components/login-form";
import { Check, FileText, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

const points = [
  "Reports are categorised and routed automatically.",
  "Your barangay desk sees the photo, the pin and the history.",
  "Every update stays attached to the report you filed.",
];

export default function LoginPage() {
  return (
    <div className="flex min-h-svh bg-[#FAFAFA]">
      {/* Left panel: brand authority, flat navy from the design system */}
      <div className="hidden flex-col justify-between border-r border-[#262626] bg-[#0F172A] p-12 text-white md:flex md:w-1/2">
        <Link
          href="/"
          aria-label="eSUMBONG home"
          className="flex w-fit flex-col items-center"
        >
          <Image
            src="/brand-emblem.png"
            alt=""
            aria-hidden
            width={320}
            height={347}
            priority
            className="h-[104px] w-auto"
          />
          <Image
            src="/brand-wordmark-reverse.png"
            alt="eSUMBONG"
            width={404}
            height={87}
            priority
            className="mt-2.5 h-10 w-auto"
          />
        </Link>

        <div className="my-auto max-w-[380px] py-12">
          <h1 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-white">
            One place to report a problem, and one place to see what happened to it.
          </h1>
          <ul className="mt-7 space-y-3.5">
            {points.map((point) => (
              <li key={point} className="flex gap-3 text-[13px] leading-6 text-[#A1A1AA]">
                <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#52525B]" strokeWidth={1.5} />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-5 text-[11.5px] text-[#52525B]">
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
        <div className="w-full max-w-sm">
          <Suspense fallback={<div className="h-96 rounded-xl border border-[#E5E5E5] bg-white" />}>
            <LoginForm />
          </Suspense>
          <p className="mt-6 text-center text-[11.5px] text-[#A1A1AA]">
            © 2026 CIVICLINK AI
          </p>
        </div>
      </div>
    </div>
  );
}
