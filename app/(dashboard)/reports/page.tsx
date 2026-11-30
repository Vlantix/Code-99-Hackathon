import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ReportsBrowser } from "@/components/reports-browser";
import { getViewer, listReports } from "@/lib/reports";

async function ReportsFeed() {
  await connection();

  const viewer = await getViewer();
  if (!viewer) redirect("/auth/login?next=/reports");

  const reports = await listReports();

  return <ReportsBrowser viewer={viewer} reports={reports} />;
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={<p className="p-6 text-[11px] text-slate-500">Loading reports...</p>}
    >
      <ReportsFeed />
    </Suspense>
  );
}
