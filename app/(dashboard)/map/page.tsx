import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { IncidentMap } from "@/components/incident-map";
import { MapSkeleton } from "@/components/skeletons";
import { toMapIncidents } from "@/lib/map-points";
import { getViewer, listActiveBarangays, listReports } from "@/lib/reports";

async function MapScreen() {
  await connection();

  const viewer = await getViewer();
  if (!viewer) redirect("/auth/login?next=/map");
  if (viewer.role === "citizen") redirect("/dashboard");

  const scopeId =
    viewer.role === "barangay_official" ? viewer.barangayId : null;
  const [reports, barangays] = await Promise.all([
    listReports({ barangayId: scopeId }),
    listActiveBarangays(),
  ]);

  const apiKey =
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    null;

  return (
    <div className="h-[calc(100dvh_-_7rem_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom))] w-full lg:h-dvh">
      <IncidentMap incidents={toMapIncidents(reports, barangays)} apiKey={apiKey} />
    </div>
  );
}

export default function IncidentMapPage() {
  return (
    <Suspense fallback={<MapSkeleton />}>
      <MapScreen />
    </Suspense>
  );
}
