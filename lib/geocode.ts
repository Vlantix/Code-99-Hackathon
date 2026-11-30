/**
 * Server-side geocoding for barangays.
 *
 * Uses Google Geocoding when GOOGLE_MAPS_API_KEY is configured (dense Philippine
 * coverage, most reliable), otherwise the free OpenStreetMap Nominatim service,
 * which needs no key and no billing.
 *
 * Nominatim coverage of Philippine barangays is uneven: it often knows the
 * barangay hall or the neighbourhood, and sometimes knows nothing. Results are
 * therefore validated against the barangay name, the city and the place type,
 * and weak matches are rejected rather than written as wrong coordinates.
 */

export type GeocodeInput = {
  name: string;
  city?: string | null;
};

export type GeocodeResult = {
  latitude: number;
  longitude: number;
  label: string;
};

const NOMINATIM_ENDPOINT = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "CivicLinkAI/1.0 (barangay report triage)";

// Rough bounding box for the Philippines: rejects matches in other countries.
const PH_BOUNDS = { minLat: 4.2, maxLat: 21.6, minLon: 116.0, maxLon: 127.1 };

// Place types that are acceptable as a barangay location. "amenity" and
// "residential" are excluded: a street or a radio station is not a barangay.
const PLACE_TYPES = new Set([
  "suburb",
  "neighbourhood",
  "quarter",
  "village",
  "hamlet",
  "city_district",
  "administrative",
  "locality",
  "town",
  "municipality",
  "city",
]);

function inPhilippines(latitude: number, longitude: number) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= PH_BOUNDS.minLat &&
    latitude <= PH_BOUNDS.maxLat &&
    longitude >= PH_BOUNDS.minLon &&
    longitude <= PH_BOUNDS.maxLon
  );
}

function normalizeName(name: string) {
  return name.replace(/^(barangay|brgy\.?)\s+/i, "").trim();
}

function normalizeCity(city: string) {
  return city
    .replace(/^city\s+of\s+/i, "")
    .replace(/^municipality\s+of\s+/i, "")
    .replace(/\s+city$/i, "")
    .trim();
}

/** Most distinctive word of the city, used to confirm the match is local. */
function cityToken(city?: string | null) {
  if (!city) return "";
  const normalized = normalizeCity(city);
  const words = normalized
    .split(/[\s,]+/)
    .filter((word) => word.length >= 4)
    .sort((a, b) => b.length - a.length);
  return (words[0] ?? normalized).toLowerCase();
}

function mentions(text: string, needle: string) {
  if (!needle) return true;
  return text.toLowerCase().includes(needle.toLowerCase());
}

function candidateQueries({ name, city }: GeocodeInput) {
  const clean = normalizeName(name);
  const where = city ? `, ${city}` : "";
  // The barangay hall is mapped far more often than the barangay boundary.
  return [
    `Barangay ${clean}${where}, Philippines`,
    `Barangay Hall ${clean}${where}, Philippines`,
    `${clean}${where}, Philippines`,
  ];
}

async function fromGoogle(
  query: string,
  key: string,
): Promise<GeocodeResult | null> {
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", query);
  url.searchParams.set("region", "ph");
  url.searchParams.set("components", "country:PH");
  url.searchParams.set("key", key);

  const response = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!response.ok) return null;

  const payload = (await response.json()) as {
    status?: string;
    results?: {
      formatted_address: string;
      geometry: { location: { lat: number; lng: number } };
    }[];
  };
  const hit = payload.status === "OK" ? payload.results?.[0] : undefined;
  if (!hit) return null;

  const { lat, lng } = hit.geometry.location;
  if (!inPhilippines(lat, lng)) return null;

  return { latitude: lat, longitude: lng, label: hit.formatted_address };
}

type NominatimHit = {
  lat?: string;
  lon?: string;
  name?: string;
  addresstype?: string;
  category?: string;
  type?: string;
  display_name?: string;
};

/** A barangay hall / neighbourhood that genuinely belongs to this barangay. */
function isPlausibleBarangay(
  hit: NominatimHit,
  name: string,
  city?: string | null,
) {
  const label = hit.display_name ?? "";
  const clean = normalizeName(name);

  // Compare against the place's own name, not the whole address: "Balabago
  // Barangay Hall, ... Jaro ..." must not match a barangay named Jaro.
  const placeName = (hit.name ?? label.split(",")[0] ?? "").trim();
  if (!mentions(placeName, clean)) return false;

  const token = cityToken(city);
  if (token && !mentions(label, token)) return false;

  const type = (hit.addresstype ?? hit.type ?? "").toLowerCase();
  if (PLACE_TYPES.has(type)) return true;

  // Barangay halls and similar civic offices are acceptable matches.
  return (
    /barangay|pamahalaan/i.test(placeName) &&
    /hall|pamahalaan|office|station/i.test(placeName)
  );
}

async function fromNominatim(
  query: string,
  name: string,
  city?: string | null,
): Promise<GeocodeResult | null> {
  const url = new URL(NOMINATIM_ENDPOINT);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "3");
  url.searchParams.set("countrycodes", "ph");

  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!response.ok) return null;

  const payload = (await response.json()) as NominatimHit[];

  for (const hit of payload ?? []) {
    if (!hit.lat || !hit.lon) continue;
    const latitude = Number(hit.lat);
    const longitude = Number(hit.lon);
    if (!inPhilippines(latitude, longitude)) continue;
    if (!isPlausibleBarangay(hit, name, city)) continue;

    return {
      latitude,
      longitude,
      label: hit.display_name ?? query,
    };
  }

  return null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Resolve a barangay name + city to coordinates, or null when not found. */
export async function geocodeBarangay(
  input: GeocodeInput,
): Promise<GeocodeResult | null> {
  const key = process.env.GOOGLE_MAPS_API_KEY;

  for (const query of candidateQueries(input)) {
    try {
      const result = key
        ? await fromGoogle(query, key)
        : await fromNominatim(query, input.name, input.city);
      if (result) return result;
    } catch (error) {
      console.error(`Geocoding failed for "${query}":`, error);
    }

    // Respect Nominatim's one-request-per-second policy between attempts.
    if (!key) await sleep(1100);
  }

  return null;
}
