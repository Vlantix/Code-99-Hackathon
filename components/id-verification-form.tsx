"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  IdCard,
  Loader2,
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

type VerificationStatus =
  | "pending_admin_review"
  | "face_match_passed"
  | "face_match_failed"
  | "verified"
  | "rejected"
  | "needs_resubmission";

type InitialDetails = {
  legalName: string;
  phoneNumber: string;
  dateOfBirth: string;
  documentType: string;
  status: VerificationStatus | null;
  similarity: number | null;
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
  const [savedStatus, setSavedStatus] = useState(initialDetails.status);

  const isVerified = savedStatus === "verified";
  const isWaitingForAdmin =
    savedStatus === "pending_admin_review" ||
    savedStatus === "face_match_passed" ||
    savedStatus === "face_match_failed";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!idImage || !selfie) {
      setError("Choose a clear photo of your ID and a current selfie.");
      return;
    }
    if (!consented) {
      setError("Consent is required before your submission can be stored.");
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

      const response = await fetch("/api/kyc/submit", {
        method: "POST",
        body: formData,
      });
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(body.error ?? "We could not submit your details.");
      }
      setSavedStatus("pending_admin_review");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "We could not submit your details. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const statusNotice = savedStatus && (
    <div
      role="status"
      className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
        isVerified
          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
          : isWaitingForAdmin && savedStatus !== "face_match_failed"
            ? "border-teal-200 bg-teal-50 text-teal-900"
            : "border-amber-200 bg-amber-50 text-amber-900"
      }`}
    >
      {isVerified ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      ) : isWaitingForAdmin ? (
        <Clock3 className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>
        {savedStatus === "verified"
          ? "An administrator approved your identity submission."
          : savedStatus === "pending_admin_review"
            ? "Your ID and selfie are submitted. An administrator will review them and run the face comparison."
            : savedStatus === "face_match_passed"
              ? `The face comparison passed${initialDetails.similarity === null ? "" : ` (${initialDetails.similarity.toFixed(1)}% similarity)`}. An administrator still needs to finish reviewing your ID.`
              : savedStatus === "face_match_failed"
                ? "The face comparison did not meet the match threshold. An administrator will review the submission and decide whether new photos are needed."
              : savedStatus === "needs_resubmission"
                ? "An administrator requested new photos. Submit a clearer ID image and selfie."
                : "An administrator could not approve this submission. You may submit again or contact your local office."}
      </span>
    </div>
  );

  return (
    <Card className="border-slate-200 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
      <CardHeader className="border-b border-slate-100 bg-slate-50/70 sm:px-8 sm:py-5">
        <CardTitle className="flex items-center gap-2 text-base font-bold">
          <IdCard className="h-4 w-4 text-teal-600" />
          Identity details and face check
        </CardTitle>
      </CardHeader>
      <CardContent className="sm:p-8">
        <form className="space-y-5" onSubmit={handleSubmit}>
          {statusNotice}

          {isWaitingForAdmin || isVerified ? (
            <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600">
              {isVerified
                ? "Your verification is complete. The submitted images have been removed."
                : "Your images are stored in a private bucket and can only be opened by an administrator. They are removed when the administrator approves, rejects, or requests new photos."}
            </p>
          ) : (
            <>
              <p className="text-xs leading-5 text-muted-foreground">
                Enter the same name and date of birth shown on your ID. Do not
                enter an ID number; the app does not need or store it.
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
                  className="block w-full rounded-lg border border-slate-200 bg-white p-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-teal-700"
                />
                <p className="text-xs text-muted-foreground">
                  JPEG or PNG, up to 5 MB. Keep the ID portrait clear and free from glare.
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
                  className="block w-full rounded-lg border border-slate-200 bg-white p-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-teal-700"
                />
                <p className="text-xs text-muted-foreground">
                  Use good lighting and look directly at the camera. A still photo cannot prove liveness.
                </p>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs leading-5 text-slate-600">
                <input
                  type="checkbox"
                  required
                  className="mt-0.5 h-4 w-4 accent-teal-600"
                  checked={consented}
                  onChange={(event) => setConsented(event.target.checked)}
                />
                <span>
                  I consent to storing my ID photo and selfie in private storage
                  for administrator review, and to an administrator sending them
                  to Amazon Rekognition for face comparison. The app stores my
                  name, date of birth, mobile number, ID type, consent time, and
                  match result. Images are removed after an administrator makes
                  a decision. The app does not store my ID number. A face match
                  does not prove the ID is authentic or detect liveness.
                </span>
              </label>
            </>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
            >
              {error}
            </p>
          )}

          {!isWaitingForAdmin && !isVerified && (
            <Button
              type="submit"
              className="h-11 w-full gap-2 bg-primary font-semibold text-primary-foreground"
              disabled={isSubmitting || !consented}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting securely…
                </>
              ) : (
                "Submit for administrator review"
              )}
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
