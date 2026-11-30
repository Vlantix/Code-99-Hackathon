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

  const scopeId =
    viewer.role === "barangay_official" ? viewer.barangayId : null;
  const [reports, barangays] = await Promise.all([
    listReports({ barangayId: scopeId }),
    listActiveBarangays(),
  ]);

  return (
    <IncidentMap
      incidents={toMapIncidents(reports, barangays)}
      apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || null}
    />
  );
}

export default function IncidentMapPage() {
  return (
    <Suspense fallback={<MapSkeleton />}>
      <MapScreen />
    </Suspense>
  );
}
