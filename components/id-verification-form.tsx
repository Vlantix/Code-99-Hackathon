"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  IdCard,
  Loader2,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const idOptions = [
  ["philippine-national-id", "Philippine National ID (PhilID / ePhilID)"],
  ["passport", "Philippine passport"],
  ["drivers-license", "Driver’s license"],
  ["umid", "UMID"],
  ["sss-id", "SSS ID"],
  ["philhealth-id", "PhilHealth ID"],
  ["postal-id", "Postal ID"],
  ["prc-id", "PRC ID"],
  ["voters-id", "Voter’s ID"],
  ["gsis-id", "GSIS ID"],
  ["senior-citizen-id", "Senior citizen ID"],
  ["pwd-id", "PWD ID"],
  ["other-government-id", "Other government-issued photo ID"],
] as const;

type VerificationStatus = "face_match_passed" | "face_match_failed";

type InitialDetails = {
  legalName: string;
  phoneNumber: string;
  dateOfBirth: string;
  documentType: string;
  status: VerificationStatus | null;
  faceCheckedAt: string | null;
};

type MatchResult = {
  faceMatch: boolean;
  similarity: number;
};

export function IdVerificationForm({
  initialDetails,
}: {
  initialDetails: InitialDetails;
}) {
  const knownDocumentType = idOptions.some(
    ([value]) => value === initialDetails.documentType,
  );
  const [documentType, setDocumentType] = useState(
    knownDocumentType ? initialDetails.documentType : "other-government-id",
  );
  const [otherDocumentType, setOtherDocumentType] = useState(
    knownDocumentType ? "" : initialDetails.documentType,
  );
  const [legalName, setLegalName] = useState(initialDetails.legalName);
  const [phoneNumber, setPhoneNumber] = useState(initialDetails.phoneNumber);
  const [dateOfBirth, setDateOfBirth] = useState(initialDetails.dateOfBirth);
  const [idImage, setIdImage] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [consented, setConsented] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [savedStatus, setSavedStatus] = useState(initialDetails.status);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);

    if (!idImage || !selfie) {
      setError("Choose a clear photo of your ID and take a current selfie.");
      return;
    }
    if (!consented) {
      setError("Consent is required before the images can be processed.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("documentType", documentType);
      formData.set("otherDocumentType", otherDocumentType.trim());
      formData.set("legalName", legalName.trim());
      formData.set("phoneNumber", phoneNumber.trim());
      formData.set("dateOfBirth", dateOfBirth);
      formData.set("idImage", idImage);
      formData.set("selfie", selfie);
      formData.set("consent", "true");

      const response = await fetch("/api/kyc/face-match", {
        method: "POST",
        body: formData,
      });
      let body: { error?: string } & Partial<MatchResult>;
      try {
        body = (await response.json()) as { error?: string } & Partial<MatchResult>;
      } catch {
        throw new Error("The server returned an invalid response.");
      }
      if (!response.ok) {
        throw new Error(body.error ?? "We could not process these images.");
      }
      const match = body as MatchResult;
      setResult(match);
      setSavedStatus(match.faceMatch ? "face_match_passed" : "face_match_failed");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "We could not process these images. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="border-slate-200 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
      <CardHeader className="border-b border-slate-100 bg-slate-50/70 sm:px-8 sm:py-5">
        <CardTitle className="flex items-center gap-2 text-base font-bold">
          <IdCard className="h-4 w-4 text-blue-600" />
          Identity details and face check
        </CardTitle>
      </CardHeader>
      <CardContent className="sm:p-8">
        <form className="space-y-5" onSubmit={handleSubmit}>
          {savedStatus && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
                savedStatus === "face_match_passed"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              {savedStatus === "face_match_passed" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>
                {savedStatus === "face_match_passed"
                  ? "Your face match passed. This does not confirm that the ID is genuine."
                  : "Your previous face check did not pass. You can submit a clearer ID photo and selfie."}
              </span>
            </div>
          )}

          <p className="text-xs leading-5 text-muted-foreground">
            Enter the same name and date of birth shown on your ID. Do not enter
            an ID number; the app does not need or store it.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-semibold" htmlFor="legal-name">
                Full name as shown on your ID
              </label>
              <input
                id="legal-name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
                value={legalName}
                onChange={(event) => setLegalName(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold" htmlFor="kyc-phone">
                Mobile number
              </label>
              <input
                id="kyc-phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                required
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold" htmlFor="kyc-birth-date">
                Date of birth
              </label>
              <input
                id="kyc-birth-date"
                type="date"
                autoComplete="bday"
                max={new Date().toISOString().slice(0, 10)}
                required
                value={dateOfBirth}
                onChange={(event) => setDateOfBirth(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold" htmlFor="document-type">
              Philippine government-issued photo ID
            </label>
            <select
              id="document-type"
              className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
              value={documentType}
              onChange={(event) => setDocumentType(event.target.value)}
            >
              {idOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {documentType === "other-government-id" && (
              <input
                aria-label="Other government-issued ID name"
                placeholder="Name of government-issued photo ID"
                required
                maxLength={80}
                value={otherDocumentType}
                onChange={(event) => setOtherDocumentType(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
              />
            )}
          </div>

          <div className="space-y-2">
            <label
              className="flex items-center gap-1.5 text-sm font-semibold"
              htmlFor="id-image"
            >
              <Upload className="h-3.5 w-3.5 text-slate-500" />
              Photo of the front of your ID
            </label>
            <input
              id="id-image"
              type="file"
              accept="image/jpeg,image/png"
              required
              onChange={(event) => setIdImage(event.target.files?.[0] ?? null)}
              className="block w-full rounded-lg border border-slate-200 bg-white p-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700"
            />
            <p className="text-xs text-muted-foreground">
              JPEG or PNG, up to 5 MB. Make sure the ID portrait is clear and not covered by glare.
            </p>
          </div>

          <div className="space-y-2">
            <label
              className="flex items-center gap-1.5 text-sm font-semibold"
              htmlFor="selfie"
            >
              <Upload className="h-3.5 w-3.5 text-slate-500" />
              Current selfie
            </label>
            <input
              id="selfie"
              type="file"
              accept="image/jpeg,image/png"
              capture="user"
              required
              onChange={(event) => setSelfie(event.target.files?.[0] ?? null)}
              className="block w-full rounded-lg border border-slate-200 bg-white p-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700"
            />
            <p className="text-xs text-muted-foreground">
              Use good lighting and look directly at the camera. This still-photo check does not detect liveness.
            </p>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs leading-5 text-slate-600">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-blue-600"
              checked={consented}
              onChange={(event) => setConsented(event.target.checked)}
            />
            <span>
              I consent to sending my ID photo and selfie to Amazon Rekognition
              for face comparison, and to storing my name, date of birth,
              mobile number, ID type, and match result for this account. The app
              does not retain the uploaded images or ID number. A match alone
              does not prove the ID is authentic.
            </span>
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
            >
              {error}
            </p>
          )}

          {result && (
            <div
              role="status"
              className={`rounded-xl border p-4 text-sm ${
                result.faceMatch
                  ? "border-emerald-200 bg-emerald-50/70"
                  : "border-amber-200 bg-amber-50/70"
              }`}
            >
              <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                {result.faceMatch ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-amber-600" />
                )}
                {result.faceMatch
                  ? "Face match passed."
                  : "The faces did not meet the match threshold."}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                Similarity score: {result.similarity.toFixed(1)}%. This result
                does not verify that the ID is genuine and does not detect
                liveness.
              </p>
            </div>
          )}

          <Button
            type="submit"
            className="h-11 w-full gap-2 bg-primary font-semibold text-primary-foreground"
            disabled={isSubmitting || !consented}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Comparing faces…
              </>
            ) : (
              "Submit and compare faces"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
