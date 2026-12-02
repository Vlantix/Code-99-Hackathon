import { connection, NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { MAX_BARANGAY_MATCH_KM, distanceKm } from "@/lib/geo";
import { reverseGeocode, reverseGeocodePlace } from "@/lib/geocode";
import { locateBarangay, phBarangays, type PhBarangay } from "@/lib/ph-barangays";
import { guessClosestBarangay } from "@/lib/ai/gemini";
import { createAdminClient } from "@/lib/supabase/admin";

/** Approximate radius in km for a configured barangay that has no area data. */
const DEFAULT_BARANGAY_RADIUS_KM = 0.8;

/**
 * Given a configured barangay row, return an approximate radius in km.
 * Uses the PSGC area when available (via the national directory), otherwise
 * falls back to a conservative default.
 */
function approximateRadiusKm(barangay: Barangay): number {
  // Look up the PSGC area for this barangay by name + municipality. Stored
  // cities are written as "City of Iloilo, Iloilo", so only the part before
  // the comma can match the directory's municipality.
  const name = normalize(barangay.name)?.replace(/^barangay /, "") ?? "";
  const city = normalize((barangay.city ?? "").split(",")[0]);
  const psgc = phBarangays().find(
    (b) =>
      normalize(b.name).replace(/^barangay /, "") === name &&
      normalize(b.municipality) === city,
  );
  if (psgc) {
    return Math.sqrt(Math.max(psgc.areaKm2, 0.5) / Math.PI);
  }
  return DEFAULT_BARANGAY_RADIUS_KM;
}

type Barangay = {
  id: string;
  name: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
};

type StoredBarangay = Barangay & { is_active: boolean };

// Best-effort per-process throttle. Detection is cheap, but it also provisions
// barangays, so anonymous callers should not be able to hammer it.
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 30;
const requestsByCaller = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(caller: string) {
  const now = Date.now();
  if (requestsByCaller.size > 2000) {
    for (const [key, entry] of requestsByCaller) {
      if (entry.resetAt <= now) requestsByCaller.delete(key);
    }
  }

  const entry = requestsByCaller.get(caller);
  if (!entry || entry.resetAt <= now) {
    requestsByCaller.set(caller, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX;
}

function normalize(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Whether a configured row and a PSGC row are the same barangay.
 *
 * Names are compared after dropping the "Barangay" prefix, because configured
 * rows are written as "Barangay Delgado-Jalandoni-Bagumbayan" while the
 * directory stores "Delgado-Jalandoni-Bagumbayan". Two centroids within ~400 m
 * are also treated as the same place, so an administrator's custom spelling
 * does not create a duplicate row.
 */
function sameBarangay(
  configured: { name: string; latitude: number | null; longitude: number | null },
  directory: { name: string; latitude: number; longitude: number },
) {
  const core = (name: string) => normalize(name).replace(/^barangay /, "");
  const configuredCore = core(configured.name);
  const directoryCore = core(directory.name);

  // A custom spelling ("Bagumbayan" for "Delgado-Jalandoni-Bagumbayan") shares
  // a whole word set. Comparing words, not substrings, keeps neighbouring City
  // Proper barangays apart: "Tanza-Esperanza" shares the word "tanza" with
  // "Bonifacio Tanza" but neither name contains the other.
  const words = (value: string) =>
    new Set(value.split(" ").filter((word) => word.length >= 4));
  const isSubset = (subset: Set<string>, superset: Set<string>) =>
    subset.size > 0 && [...subset].every((word) => superset.has(word));

  const nameMatches =
    Boolean(configuredCore && directoryCore) &&
    (configuredCore === directoryCore ||
      configuredCore.includes(directoryCore) ||
      directoryCore.includes(configuredCore) ||
      isSubset(words(configuredCore), words(directoryCore)) ||
      isSubset(words(directoryCore), words(configuredCore)));

  const km =
    configured.latitude === null || configured.longitude === null
      ? null
      : distanceKm(configured, directory);

  // A name alone is not enough: Iloilo City Proper has a "Bonifacio" and a
  // "Bonifacio Tanza" four kilometres apart, so the pins must agree too.
  if (nameMatches) return km === null || km <= 2;

  // No shared name: only an administrator's custom row placed on the exact
  // same spot counts, otherwise two distinct barangays would merge.
  return km !== null && km <= 0.1;
}

/**
 * A small, bounded set of nearby configured barangays for the Gemini guesser.
 * Returns up to `limit` barangays sorted by distance, each annotated with the
 * PSGC area when available (used by the guesser as a rough extent cue).
 */
let psgcAreaByName: Map<string, number> | null = null;

function nearbyCandidates(
  barangays: Barangay[],
  point: { latitude: number; longitude: number },
  limit = 15,
): Array<{
  id: string;
  name: string;
  city: string | null;
  latitude: number;
  longitude: number;
  areaKm2?: number | null;
}> {
  const withDist = barangays
    .map((b) => ({
      b,
      km: distanceKm(point, b),
    }))
    .filter((item) => item.km !== null)
    .sort((a, b) => a.km! - b.km!);

  // Build a flat name->area map from the PSGC directory. Many barangay names
  // are unique within Iloilo City, so matching by name is enough for the
  // guesser's rough extent cue; province+municipality keys are unnecessary.
  // Memoize across calls within this module's lifetime (per-process in Next.js).
  if (!psgcAreaByName) {
    const map = new Map<string, number>();
    for (const p of phBarangays()) {
      map.set(p.name.toLowerCase(), p.areaKm2);
    }
    psgcAreaByName = map;
  }

  const out: Array<{
    id: string;
    name: string;
    city: string | null;
    latitude: number;
    longitude: number;
    areaKm2?: number | null;
  }> = [];
  for (const item of withDist) {
    if (out.length >= limit) break;
    const nameLower = item.b.name.toLowerCase();
    const area = psgcAreaByName.get(nameLower) ?? null;
    const lat = item.b.latitude;
    const lng = item.b.longitude;
    if (lat == null || lng == null) continue;
    out.push({
      id: item.b.id,
      name: item.b.name,
      city: item.b.city,
      latitude: lat,
      longitude: lng,
      areaKm2: area ?? null,
    });
  }
  return out;
}

function asBarangay(row: StoredBarangay | Barangay): Barangay {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    latitude: row.latitude,
    longitude: row.longitude,
  };
}

/**
 * Make the detected national barangay selectable.
 *
 * A resident may live in a barangay nobody has configured yet, and reports can
 * only point at a `barangays` row. The national directory supplies the official
 * name, municipality, province and centroid, so this creates (or re-activates)
 * exactly that row instead of assigning the resident to a neighbouring barangay.
 */
async function ensureConfiguredBarangay(
  directoryBarangay: PhBarangay,
): Promise<Barangay | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("barangays")
    .select("id, name, city, latitude, longitude, is_active");

  if (error) {
    console.error("Could not read barangays for provisioning:", error.message);
    return null;
  }

  const municipality = normalize(directoryBarangay.municipality);
  // PSGC names sometimes already start with "Barangay" (e.g. "Barangay 394").
  const bareName =
    directoryBarangay.name.replace(/^(barangay|baranggay|brgy\.?|bgy\.?)\s+/i, "").trim() ||
    directoryBarangay.name;
  const cityName =
    [directoryBarangay.municipality, directoryBarangay.province]
      .filter(Boolean)
      .join(", ") || "Philippines";
  const byName = new Map(
    (data ?? []).map((row) => [normalize(row.name), row as StoredBarangay]),
  );

  // `barangays.name` is unique, and many barangays share a name nationwide, so
  // the first candidate that is free (or already this municipality's) wins.
  const candidates = [
    `Barangay ${bareName}`,
    `Barangay ${bareName} (${directoryBarangay.municipality})`,
    `Barangay ${bareName} (${cityName})`,
    `Barangay ${bareName} (${directoryBarangay.psgc})`,
  ];

  for (const candidate of candidates) {
    const existing = byName.get(normalize(candidate));

    if (!existing) {
      const { data: created, error: insertError } = await admin
        .from("barangays")
        .insert({
          name: candidate,
          city: cityName,
          latitude: directoryBarangay.latitude,
          longitude: directoryBarangay.longitude,
          is_active: true,
        })
        .select("id, name, city, latitude, longitude")
        .single();

      if (created) return created;
      if (insertError?.code !== "23505") {
        console.error("Could not add detected barangay:", insertError?.message);
        return null;
      }
      // Another request created that name first; try the next candidate.
      continue;
    }

    const existingMunicipality = normalize((existing.city ?? "").split(",")[0]);
    if (municipality && existingMunicipality === municipality) {
      if (!existing.is_active) {
        const { error: activateError } = await admin
          .from("barangays")
          .update({
            is_active: true,
            latitude: existing.latitude ?? directoryBarangay.latitude,
            longitude: existing.longitude ?? directoryBarangay.longitude,
          })
          .eq("id", existing.id);
        if (activateError) {
          console.error("Could not activate barangay:", activateError.message);
        }
      }
      return asBarangay(existing);
    }
  }

  return null;
}

/**
 * Identify the barangay for a point:
 *
 * 1. the nearest barangay an administrator has already configured, when close
 *    and when the national directory does not place the point inside another
 *    barangay;
 * 2. the candidate whose official name appears in the reverse-geocoded address;
 * 3. the national PSGC directory (42k barangays), provisioning the match when it
 *    is not configured yet.
 *
 * Open to signed-out visitors too: it only returns public geographic data, and
 * sign-up needs it before an account exists.
 */
export async function POST(request: NextRequest) {
  await connection();

  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 },
      );
    }

    const caller =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (isRateLimited(caller)) {
      return NextResponse.json(
        { error: "Too many location lookups. Please wait a moment and try again." },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      latitude?: unknown;
      longitude?: unknown;
    };
    const latitude =
      typeof body.latitude === "number" ? body.latitude : Number.NaN;
    const longitude =
      typeof body.longitude === "number" ? body.longitude : Number.NaN;

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return NextResponse.json(
        { error: "Could not read a valid location from your device." },
        { status: 400 },
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("barangays")
      .select("id, name, city, latitude, longitude")
      .eq("is_active", true);

    if (error) {
      console.error("Could not load barangays for detection:", error.message);
      return NextResponse.json(
        { error: "Could not load barangays right now." },
        { status: 500 },
      );
    }

    const barangays = (data ?? []) as Barangay[];
    const point = { latitude, longitude };

    // The national directory knows every barangay, so it can overrule a
    // configured neighbour that merely has a closer centroid. Adjacent City
    // Proper barangays are only a few hundred metres apart: a pin inside
    // Bonifacio Tanza would otherwise resolve to Delgado-Jalandoni-Bagumbayan
    // whenever the latter is the closest row an administrator has configured.
    const nationalMatch = locateBarangay(point);

    // Only containment is authoritative. A nearest-centroid guess from the
    // directory must not displace a configured pin that is much closer.
    const authoritative = nationalMatch?.inside ? nationalMatch : null;
    const agreesWithDirectory = (candidate: Barangay) =>
      !authoritative || sameBarangay(candidate, authoritative.barangay);

    // 1. A configured barangay whose approximate extent covers the point is
    // preferred over one that is merely closer, mirroring the logic in
    // `locateBarangay` (ph-barangays.ts) but limited to configured rows.
    let containing: { barangay: Barangay; km: number } | null = null;
    let nearest: { barangay: Barangay; km: number } | null = null;

    for (const barangay of barangays) {
      const km = distanceKm(point, barangay);
      if (km === null) continue;

      if (!nearest || km < nearest.km) {
        nearest = { barangay, km };
      }

      // Approximate the barangay's extent from its area, same as locateBarangay.
      const radiusKm = approximateRadiusKm(barangay);
      if (km <= radiusKm && (!containing || km < containing.km)) {
        containing = { barangay, km };
      }
    }

    if (
      containing &&
      containing.km <= MAX_BARANGAY_MATCH_KM &&
      agreesWithDirectory(containing.barangay)
    ) {
      return NextResponse.json({
        barangay: containing.barangay,
        distanceKm: Number(containing.km.toFixed(2)),
        method: "distance",
        inside: true,
      });
    }

    if (
      nearest &&
      nearest.km <= MAX_BARANGAY_MATCH_KM &&
      agreesWithDirectory(nearest.barangay)
    ) {
      return NextResponse.json({
        barangay: nearest.barangay,
        distanceKm: Number(nearest.km.toFixed(2)),
        method: "distance",
        inside: false,
      });
    }

    // 1b. Optional: when Gemini is configured, ask it to choose the best
    // candidate among the nearest configured barangays. This is a cheap,
    // opt-in improvement for borderline or dense-urban cases; it degrades
    // to the other methods when no key is present or the call fails.
    const geminiPick = await guessClosestBarangay(point, nearbyCandidates(barangays, point));
    if (geminiPick) {
      const chosen = barangays.find((b) => b.id === geminiPick.barangayId);
      if (chosen && agreesWithDirectory(chosen)) {
        const km = distanceKm(point, chosen);
        return NextResponse.json({
          barangay: chosen,
          distanceKm: km === null ? null : Number(km.toFixed(2)),
          method: "gemini",
          reason: geminiPick.reason,
        });
      }
    }

    // 2. The barangay may be named in the address even without a stored pin.
    // Also match when a reverse-geocoded district/neighbourhood name appears
    // inside a configured barangay's name (e.g. "jaro" matches "Luna (Jaro)").
    const reverse = await reverseGeocode(point);

    if (reverse) {
      const matches = barangays
        .map((barangay) => {
          const core = normalize(barangay.name).replace(/^barangay /, "");
          if (core.length < 3) return null;
          const hit = reverse.names.some(
            (name) =>
              name === core ||
              name === `barangay ${core}` ||
              name === `brgy ${core}` ||
              name === `brgy. ${core}` ||
              // District/neighbourhood name appears inside the barangay name:
              // "jaro" matches "Luna (Jaro)", "San Isidro (Jaro)", etc.
              core.includes(name) ||
              // The barangay name appears as a word in the reverse address:
              // "cuartero" matches a barangay named "Cuartero" if one exists.
              name.includes(core),
          );
          return hit ? { barangay, core } : null;
        })
        .filter((match): match is { barangay: Barangay; core: string } =>
          Boolean(match),
        )
        .sort((a, b) => b.core.length - a.core.length);

      if (matches.length > 0) {
        // Prefer the closest matching barangay, not the longest name.
        // When Nominatim returns a district name like "Jaro", several
        // barangays may match; the nearest one is the best guess.
        let best: { barangay: Barangay; km: number; core: string } | null = null;
        for (const match of matches) {
          const km = distanceKm(point, match.barangay);
          if (km === null) continue;
          if (!best || km < best.km) {
            best = { barangay: match.barangay, km, core: match.core };
          }
        }

        if (best) {
          return NextResponse.json({
            barangay: best.barangay,
            distanceKm: Number(best.km.toFixed(2)),
            method: "address",
          });
        }
      }
    }

    // 3. The national directory knows every barangay, configured or not.
    const national = nationalMatch;
    if (national) {
      // An administrator may already have this barangay under a different
      // spelling; reuse that row instead of provisioning a second one.
      const equivalent = barangays.find((barangay) =>
        sameBarangay(barangay, national.barangay),
      );
      if (equivalent) {
        return NextResponse.json({
          barangay: equivalent,
          distanceKm: Number(national.km.toFixed(2)),
          method: "national",
          inside: national.inside,
          psgc: national.barangay.psgc,
        });
      }

      const configured = await ensureConfiguredBarangay(national.barangay);
      if (configured) {
        return NextResponse.json({
          barangay: configured,
          distanceKm: Number(national.km.toFixed(2)),
          method: "national",
          inside: national.inside,
          psgc: national.barangay.psgc,
        });
      }
    }

    // Nothing fits this point. Name the place anyway, so the resident knows
    // which barangay an administrator still has to add.
    const place = await reverseGeocodePlace(point);
    const where = place
      ? [place.name, place.city].filter(Boolean).join(", ")
      : "";

    return NextResponse.json(
      {
        error: where
          ? `That spot looks like ${where}, which is not in the barangay directory. Choose the closest barangay from the list.`
          : "We could not match your location to a barangay yet. Pick your barangay from the list, or ask an administrator to set the barangay's location.",
        place,
      },
      { status: 404 },
    );
  } catch (error) {
    console.error("Unexpected barangay detection error:", error);
    return NextResponse.json(
      { error: "Could not detect your barangay right now." },
      { status: 500 },
    );
  }
}
