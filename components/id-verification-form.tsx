"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, IdCard, Loader2, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type MatchResult = {
  faceMatch: boolean;
  similarity: number;
  needsManualReview: true;
};

export function IdVerificationForm() {
  const [documentType, setDocumentType] = useState("philippine-national-id");
  const [idImage, setIdImage] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [consented, setConsented] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);

    if (!idImage || !selfie) {
      setError("Choose an image of your ID and a selfie to continue.");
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
      setResult(body as MatchResult);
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
          Document and selfie check
        </CardTitle>
      </CardHeader>
      <CardContent className="sm:p-8">
        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <label
              className="text-sm font-semibold text-foreground"
              htmlFor="document-type"
            >
              Philippine ID type
            </label>
            <select
              id="document-type"
              className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              value={documentType}
              onChange={(event) => setDocumentType(event.target.value)}
            >
              <option value="philippine-national-id">
                Philippine National ID
              </option>
              <option value="drivers-license">Driver&apos;s license</option>
            </select>
          </div>

          <div className="space-y-2">
            <label
              className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
              htmlFor="id-image"
            >
              <Upload className="h-3.5 w-3.5 text-slate-500" />
              Front of your ID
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
              Use a clear image showing the ID photo. JPEG or PNG, up to 5 MB.
            </p>
          </div>

          <div className="space-y-2">
            <label
              className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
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
              Take a clear, front-facing selfie in good lighting. This check
              compares still images and does not detect liveness.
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
              I consent to sending these images to Amazon Rekognition for face
              comparison. This app does not save the images. A face match does
              not prove the ID is genuine; a person must review the document.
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
                  ? "The faces appear to match."
                  : "The faces did not meet the match threshold."}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                Similarity score: {result.similarity.toFixed(1)}%. This is not an
                approval. Your ID still needs human review for validity.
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
                Comparing images…
              </>
            ) : (
              "Compare faces"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
