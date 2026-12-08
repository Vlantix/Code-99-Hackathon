"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Check, FileCheck2, Loader2, RefreshCw, ShieldX } from "lucide-react";

type ReviewStatus = "pending_admin_review" | "face_match_passed" | "face_match_failed";
type Decision = "verified" | "rejected" | "needs_resubmission";

type Submission = {
  userId: string;
  legalName: string;
  phoneNumber: string;
  dateOfBirth: string;
  documentType: string;
  status: ReviewStatus;
  consentedAt: string;
  faceCheckedAt: string | null;
  similarity: number | null;
  updatedAt: string;
  idImageUrl: string | null;
  selfieUrl: string | null;
};

function dateLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function IdentityReviewAdmin() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/identity-verifications", {
        cache: "no-store",
      });
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
        submissions?: Submission[];
      };
      if (!response.ok) throw new Error(body.error ?? "Could not load identity submissions.");
      setSubmissions(body.submissions ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load identity submissions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadSubmissions(), 0);
    return () => window.clearTimeout(timer);
  }, [loadSubmissions]);

  async function runFaceMatch(userId: string) {
    setBusyId(userId);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/kyc/face-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
        faceMatch?: boolean;
        similarity?: number;
      };
      if (!response.ok) throw new Error(body.error ?? "Face comparison failed.");
      setNotice(
        body.faceMatch
          ? `Face match passed (${(body.similarity ?? 0).toFixed(1)}%). Review the ID before approving.`
          : "Face match did not meet the threshold. Request new photos or reject the submission.",
      );
      await loadSubmissions();
    } catch (matchError) {
      setError(matchError instanceof Error ? matchError.message : "Face comparison failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function decide(userId: string, decision: Decision) {
    setBusyId(userId);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/identity-verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, decision }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not save the review decision.");
      setNotice(
        decision === "verified"
          ? "Identity verified. The submitted images were deleted."
          : decision === "needs_resubmission"
            ? "New photos requested. The submitted images were deleted."
            : "Submission rejected. The submitted images were deleted.",
      );
      await loadSubmissions();
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : "Could not save the review decision.");
    } finally {
      setBusyId(null);
    }
  }

  const imageItems = (submission: Submission) => [
    { label: "ID photo", src: submission.idImageUrl },
    { label: "Selfie", src: submission.selfieUrl },
  ];

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-teal-700">
            Administrator tools
          </p>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">
            Identity verification review
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-5 text-slate-500">
            Review submitted IDs and selfies. Only an administrator can open these images or run the AWS face comparison.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadSubmissions()}
          disabled={loading}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh queue
        </button>
      </header>

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {loading ? (
        <div className="mt-5 flex items-center justify-center rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading identity submissions…
        </div>
      ) : submissions.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileCheck2 className="mx-auto h-7 w-7 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-800">No identity submissions waiting</p>
          <p className="mt-1 text-xs text-slate-500">New submissions will appear here for administrator review.</p>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {submissions.map((submission) => {
            const busy = busyId === submission.userId;
            return (
              <article key={submission.userId} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{submission.legalName}</h2>
                    <p className="mt-1 text-xs text-slate-500">{submission.documentType}</p>
                    <p className="mt-1 text-xs text-slate-500">Submitted {dateLabel(submission.updatedAt)}</p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                    submission.status === "pending_admin_review"
                      ? "bg-teal-50 text-teal-700"
                      : submission.status === "face_match_passed"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                  }`}>
                    {submission.status === "pending_admin_review" ? "Needs face check" : submission.status === "face_match_passed" ? "Face matched" : "Face did not match"}
                  </span>
                </div>

                <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_280px] sm:p-5">
                  <dl className="grid content-start gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-slate-500">Mobile</dt>
                      <dd className="mt-0.5 font-medium text-slate-800">{submission.phoneNumber}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Date of birth</dt>
                      <dd className="mt-0.5 font-medium text-slate-800">{submission.dateOfBirth}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Consent recorded</dt>
                      <dd className="mt-0.5 font-medium text-slate-800">{dateLabel(submission.consentedAt)}</dd>
                    </div>
                    {submission.similarity !== null && (
                      <div>
                        <dt className="text-xs text-slate-500">Face similarity</dt>
                        <dd className="mt-0.5 font-semibold text-slate-800">{submission.similarity.toFixed(1)}%</dd>
                      </div>
                    )}
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-slate-500">Account reference</dt>
                      <dd className="mt-0.5 break-all font-mono text-[11px] text-slate-600">{submission.userId}</dd>
                    </div>
                  </dl>

                  <div className="grid grid-cols-2 gap-2">
                    {imageItems(submission).map(({ label, src }) => (
                      <a
                        key={label}
                        href={src ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="group overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                      >
                        {src ? (
                          <Image src={src} alt={label} width={320} height={240} unoptimized className="aspect-[4/3] w-full object-cover transition group-hover:scale-[1.02]" />
                        ) : (
                          <span className="flex aspect-[4/3] items-center justify-center text-xs text-slate-400">Image unavailable</span>
                        )}
                        <span className="block px-2 py-1.5 text-center text-xs font-semibold text-slate-600">{label}</span>
                      </a>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50/70 p-4 sm:px-5">
                  {submission.status === "pending_admin_review" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runFaceMatch(submission.userId)}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-600 px-3.5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-50"
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldX className="h-4 w-4" />}
                      Run AWS face comparison
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy || submission.status !== "face_match_passed"}
                        onClick={() => void decide(submission.userId, "verified")}
                        className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" /> Approve identity
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide(submission.userId, "needs_resubmission")}
                        className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        Request new photos
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide(submission.userId, "rejected")}
                        className="inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-3.5 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        <ShieldX className="h-4 w-4" /> Reject
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
