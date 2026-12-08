import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { IdentityReviewAdmin } from "@/components/identity-review-admin";
import { StaffSkeleton } from "@/components/skeletons";
import { getViewer } from "@/lib/reports";

async function IdentityReviewGate() {
  await connection();
  const viewer = await getViewer();
  if (!viewer) redirect("/auth/login?next=/government/identity");
  if (viewer.role !== "admin") redirect("/government");
  return <IdentityReviewAdmin />;
}

export default function IdentityReviewPage() {
  return (
    <Suspense fallback={<StaffSkeleton />}>
      <IdentityReviewGate />
    </Suspense>
  );
}
