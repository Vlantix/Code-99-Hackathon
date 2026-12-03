import { ShieldCheck } from "lucide-react";
import { IdVerificationForm } from "@/components/id-verification-form";

export default function IdentityVerificationPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-4 pt-4 sm:px-6 sm:py-5">
      <header>
        <p className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-white px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-blue-700 shadow-sm">
          <ShieldCheck className="h-3 w-3" />
          Account verification
        </p>
        <h1 className="mt-3 text-[23px] font-extrabold leading-7 tracking-tight text-slate-900 sm:mt-1 sm:text-[20px] sm:leading-6">
          Verify your identity
        </h1>
        <p className="mt-1 max-w-xl text-[12px] leading-5 text-slate-500 sm:text-[11.5px]">
          Upload a Philippine National ID or driver&apos;s license and a current
          selfie. We compare the faces. This check does not verify that the
          document is authentic, and a match is never an approval on its own.
        </p>
      </header>

      <IdVerificationForm />
    </div>
  );
}
