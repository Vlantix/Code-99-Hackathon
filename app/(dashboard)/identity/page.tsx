import { connection } from "next/server";
import { ShieldCheck } from "lucide-react";
import { IdVerificationForm } from "@/components/id-verification-form";
import { createClient } from "@/lib/supabase/server";

export default async function IdentityVerificationPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const metadata = user?.user_metadata ?? {};
  const { data: verification } = user
    ? await supabase
        .from("identity_verifications")
        .select("legal_name, phone_number, date_of_birth, document_type, status, similarity")
        .eq("user_id", user.id)
        .maybeSingle()
    : { data: null };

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
          Confirm your registration details, then submit a government-issued
          Philippine photo ID and a current selfie for administrator review.
          An administrator runs the face comparison; it does not authenticate
          the document or detect liveness.
        </p>
      </header>

      <IdVerificationForm
        initialDetails={{
          legalName:
            verification?.legal_name ??
            (typeof metadata.full_name === "string" ? metadata.full_name : ""),
          phoneNumber:
            verification?.phone_number ??
            (typeof metadata.phone_number === "string"
              ? metadata.phone_number
              : ""),
          dateOfBirth:
            verification?.date_of_birth ??
            (typeof metadata.date_of_birth === "string"
              ? metadata.date_of_birth
              : ""),
          documentType: verification?.document_type ?? "philippine-national-id",
          status: verification?.status ?? null,
          similarity: verification?.similarity ?? null,
        }}
      />
    </div>
  );
}
