import Link from "next/link";
import { AlertTriangle } from "lucide-react";

/** Shown when a staff account exists but has no barangay assignment yet. */
export function UnassignedNotice() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <h1 className="text-[14px] font-bold text-amber-950">
              No barangay assigned yet
            </h1>
            <p className="mt-1 text-[11.5px] leading-5 text-amber-900">
              Your account has the barangay official role but is not linked to a
              barangay, so no reports are in scope. Ask a city administrator to
              assign your barangay, then reload this page.
            </p>
            <Link
              href="/dashboard"
              className="mt-3 inline-flex h-8 items-center rounded-lg border border-amber-300 bg-white px-3 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
            >
              Back to my dashboard
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
