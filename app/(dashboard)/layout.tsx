import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { AppShellSkeleton } from "@/components/skeletons";
import { countNeedsReview, getScopeStats, getViewer } from "@/lib/reports";

async function Shell({ children }: { children: React.ReactNode }) {
  await connection();

  const viewer = await getViewer();
  if (!viewer) redirect("/auth/login");

  // Barangay officers are scored on their own barangay, never the whole city.
  const scopeId =
    viewer.role === "barangay_official" ? viewer.barangayId : null;

  const [stats, pendingCount] = await Promise.all([
    getScopeStats(scopeId),
    countNeedsReview(scopeId),
  ]);

  return (
    <AppShell viewer={viewer} stats={stats} pendingCount={pendingCount}>
      {children}
    </AppShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
