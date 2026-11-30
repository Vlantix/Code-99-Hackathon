import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { TriageInbox } from "@/components/triage-inbox";
import { UnassignedNotice } from "@/components/assignment-notice";
import { getViewer, listReports } from "@/lib/reports";

type SearchParams = Promise<{ view?: string | string[] }>;

async function TriageQueue({ searchParams }: { searchParams: SearchParams }) {
  await connection();

  const viewer = await getViewer();
  if (!viewer) redirect("/auth/login?next=/government");
  if (viewer.role === "citizen") redirect("/dashboard");

  if (viewer.role === "barangay_official" && !viewer.barangayId) {
    return <UnassignedNotice />;
  }

  // Triage is scoped: an officer only triages their designated barangay.
  const [{ view }, reports] = await Promise.all([
    searchParams,
    listReports({
      barangayId:
        viewer.role === "barangay_official" ? viewer.barangayId : null,
    }),
  ]);
  const officeLabel =
    viewer.role === "admin"
      ? "Citywide"
      : (viewer.barangayName ?? "Your barangay");
  const initialView =
    view === "duplicates" || view === "dispatched" ? view : null;

  return (
    <TriageInbox
      viewer={viewer}
      reports={reports}
      officeLabel={officeLabel}
      initialView={initialView}
    />
  );
}

export default function GovernmentPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense
      fallback={<p className="p-6 text-[11px] text-slate-500">Loading queue...</p>}
    >
      <TriageQueue searchParams={searchParams} />
    </Suspense>
  );
}
