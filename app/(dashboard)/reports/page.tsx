import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ReportsBrowser } from "@/components/reports-browser";
import { PageSkeleton } from "@/components/skeletons";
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
    <Suspense fallback={<PageSkeleton rows={4} />}>
      <ReportsFeed />
    </Suspense>
  );
}
