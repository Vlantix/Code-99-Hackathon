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

  // Read on the server so a deployed build that never saw .env.local still gets
  // the key: NEXT_PUBLIC_* values are frozen into the client bundle at build
  // time, while this runs per request against the host's environment.
  const apiKey =
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    null;

  return (
    <IncidentMap
      incidents={toMapIncidents(reports, barangays)}
      apiKey={apiKey}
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
