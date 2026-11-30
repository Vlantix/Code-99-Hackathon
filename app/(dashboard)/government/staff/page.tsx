import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { StaffAdmin } from "@/components/staff-admin";
import { getViewer } from "@/lib/reports";

async function StaffGate() {
  await connection();

  const viewer = await getViewer();
  if (!viewer) redirect("/auth/login?next=/government/staff");
  if (viewer.role !== "admin") redirect("/government");

  return <StaffAdmin />;
}

export default function StaffPage() {
  return (
    <Suspense
      fallback={<p className="p-6 text-[11px] text-slate-500">Loading staff...</p>}
    >
      <StaffGate />
    </Suspense>
  );
}
