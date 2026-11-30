/**
 * Server-side geocoding for barangays.
 *
 * Uses Google Geocoding when GOOGLE_MAPS_API_KEY is configured (dense Philippine
 * coverage, most reliable), otherwise the free OpenStreetMap Nominatim service,
 * which needs no key and no billing.
 *
 * Nominatim coverage of Philippine barangays is uneven: it often knows the
 * barangay hall or the neighbourhood, and sometimes knows nothing. Names typed
 * by hand also drift ("Baranggay Hughes", "Jaro Hall"), so the search strips
 * common prefixes and suffixes and retries, and the matcher accepts a local
 * civic building or street when the name and city both confirm it. Weak,
 * out-of-city matches are still rejected rather than written as wrong
 * coordinates.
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

export type ReverseGeocodeResult = {
  label: string;
  /** Place names found in the address, already lowercased. */
  names: string[];
};

const NOMINATIM_SEARCH = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_REVERSE = "https://nominatim.openstreetmap.org/reverse";
const USER_AGENT = "CivicLinkAI/1.0 (barangay report triage)";

// Rough bounding box for the Philippines: rejects matches in other countries.
const PH_BOUNDS = { minLat: 4.2, maxLat: 21.6, minLon: 116.0, maxLon: 127.1 };

// Place types that can stand in for a barangay location: administrative areas,
// neighbourhoods and (below) local civic landmarks.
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

// Landmarks inside a barangay. A barangay hall, chapel or main street is a few
// hundred metres off at worst, which still routes residents to the right desk.
const LANDMARK_TYPES = new Set([
  "amenity",
  "building",
  "office",
  "public_building",
  "road",
  "residential",
  "pedestrian",
  "footway",
  "path",
]);

/** Nominatim reverse `address` keys that name a barangay-level place. */
const ADDRESS_NAME_KEYS = [
  "village",
  "suburb",
  "neighbourhood",
  "quarter",
  "hamlet",
  "city_district",
  "town",
  "municipality",
  "city",
  "county",
];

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

/** Drop "Barangay"/"Baranggay"/"Brgy"/"Bgy" (including common misspellings). */
function normalizeName(name: string) {
  return name
    .replace(/^(barangays?|baranggays?|brgy\.?|bgy\.?|bray\.?)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The searchable core: no prefix, and no trailing "Hall". */
function coreName(name: string) {
  const clean = normalizeName(name);
  const withoutHall = clean
    .replace(
      /\s+(multi-?purpose\s+hall|barangay\s+hall|brgy\.?\s+hall|covered\s+court|hall)$/i,
      "",
    )
    .trim();
  return withoutHall.length >= 3 ? withoutHall : clean;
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

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Whole-word match, so "san antonio" does not match "san antonio street"... */
function hasWord(text: string, word: string) {
  if (!word) return false;
  return new RegExp(`\\b${escapeRegExp(word)}\\b`, "i").test(text);
}

function candidateQueries({ name, city }: GeocodeInput) {
  const clean = normalizeName(name);
  const core = coreName(name);
  const where = city ? `, ${city}` : "";
  // A barangay hall is mapped far more often than the boundary, and the short
  // name catches district-level matches such as Jaro.
  const queries = [
    `Barangay ${core}${where}, Philippines`,
    `Barangay Hall ${core}${where}, Philippines`,
    `${core}${where}, Philippines`,
    `${clean}${where}, Philippines`,
  ];

  return [...new Set(queries.map((query) => query.trim()))].slice(0, 3);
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
    signal: AbortSignal.timeout(6000),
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

/** A place that genuinely belongs to this barangay in this city. */
function isPlausibleBarangay(
  hit: NominatimHit,
  name: string,
  city?: string | null,
) {
  const label = hit.display_name ?? "";
  const placeName = (hit.name ?? label.split(",")[0] ?? "").trim();
  const core = coreName(name);

  // Compare against the place's own name, not the whole address: "Balabago
  // Barangay Hall, ... Jaro ..." must not match a barangay named Jaro.
  if (!core || !hasWord(placeName, core)) return false;

  const token = cityToken(city);
  if (token && !label.toLowerCase().includes(token)) return false;

  const type = (hit.addresstype ?? hit.type ?? "").toLowerCase();
  if (PLACE_TYPES.has(type) || LANDMARK_TYPES.has(type)) return true;

  // Barangay halls and similar civic offices are acceptable matches.
  return /barangay|pamahalaan|hall|office|station/i.test(placeName);
}

async function fromNominatim(
  query: string,
  name: string,
  city?: string | null,
): Promise<GeocodeResult | null> {
  const url = new URL(NOMINATIM_SEARCH);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "5");
  url.searchParams.set("countrycodes", "ph");

  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" },
    signal: AbortSignal.timeout(6000),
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

export type ReversePlaceResult = {
  /** Barangay-level place name, without a "Barangay" prefix. */
  name: string | null;
  city: string | null;
  label: string;
};

/**
 * Name the barangay a device position sits in, so a new barangay can be added
 * from "Use my location" without typing its name by hand.
 */
export async function reverseGeocodePlace({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}): Promise<ReversePlaceResult | null> {
  if (!inPhilippines(latitude, longitude)) return null;

  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();

  if (key) {
    try {
      const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
      url.searchParams.set("latlng", `${latitude},${longitude}`);
      url.searchParams.set("region", "ph");
      url.searchParams.set("key", key);
      const response = await fetch(url, {
        signal: AbortSignal.timeout(6000),
        cache: "no-store",
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          status?: string;
          results?: {
            formatted_address: string;
            address_components: {
              long_name: string;
              types?: string[];
            }[];
          }[];
        };
        const hit = payload.status === "OK" ? payload.results?.[0] : undefined;
        if (hit) {
          const byType = (...wanted: string[]) =>
            hit.address_components.find((component) =>
              (component.types ?? []).some((type) => wanted.includes(type)),
            )?.long_name ?? null;
          // Most specific first: a barangay is usually a neighbourhood or
          // sublocality, while "suburb"/"city_district" is a wider district.
          const name = byType(
            "neighborhood",
            "sublocality_level_1",
            "sublocality",
            "administrative_area_level_3",
            "village",
            "quarter",
          );
          const city = byType(
            "locality",
            "postal_town",
            "administrative_area_level_2",
          );
          if (name || city) {
            return { name, city, label: hit.formatted_address };
          }
        }
        console.warn(
          `Google reverse place lookup returned ${payload.status ?? "no status"}; falling back to OpenStreetMap.`,
        );
      }
    } catch (error) {
      console.error("Google reverse place lookup failed:", error);
    }
  }

  try {
    const url = new URL(NOMINATIM_REVERSE);
    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("zoom", "16");
    url.searchParams.set("addressdetails", "1");
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!response.ok) return null;

    const payload = (await response.json()) as {
      display_name?: string;
      address?: Record<string, string>;
    };
    const address = payload.address ?? {};
    // Most specific first: OSM often tags the barangay as the neighbourhood,
    // while "suburb" is the wider district (Jaro, Molo, ...).
    const name =
      address.neighbourhood ??
      address.quarter ??
      address.village ??
      address.suburb ??
      address.hamlet ??
      address.city_district ??
      null;
    const city = address.city ?? address.town ?? address.municipality ?? null;

    return {
      name,
      city,
      label: payload.display_name ?? `${latitude}, ${longitude}`,
    };
  } catch (error) {
    console.error("Reverse place lookup failed:", error);
    return null;
  }
}

/** Resolve a barangay name + city to coordinates, or null when not found. */
export async function geocodeBarangay(
  input: GeocodeInput,
): Promise<GeocodeResult | null> {
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();
  const queries = candidateQueries(input);

  if (key) {
    for (const query of queries) {
      try {
        const result = await fromGoogle(query, key);
        if (result) return result;
      } catch (error) {
        console.error(`Google geocoding failed for "${query}":`, error);
      }
    }
  }

  // Nominatim needs no key and no billing, so it also carries the request when
  // the Google project has billing disabled and answers REQUEST_DENIED.
  for (const [index, query] of queries.entries()) {
    try {
      const result = await fromNominatim(query, input.name, input.city);
      if (result) return result;
    } catch (error) {
      console.error(`Nominatim geocoding failed for "${query}":`, error);
    }

    // Respect Nominatim's one-request-per-second policy between attempts.
    if (index < queries.length - 1) await sleep(1100);
  }

  return null;
}

/**
 * Turn coordinates into the barangay-level place names the address contains.
 * Used when no barangay has a stored pin yet: the resident's own location can
 * still identify their barangay from the address.
 */
export async function reverseGeocode({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}): Promise<ReverseGeocodeResult | null> {
  if (!inPhilippines(latitude, longitude)) return null;

  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();

  if (key) {
    try {
      const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
      url.searchParams.set("latlng", `${latitude},${longitude}`);
      url.searchParams.set("region", "ph");
      url.searchParams.set("key", key);
      const response = await fetch(url, {
        signal: AbortSignal.timeout(6000),
        cache: "no-store",
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          status?: string;
          results?: {
            formatted_address: string;
            address_components: { long_name: string; short_name: string }[];
          }[];
        };
        const hit = payload.status === "OK" ? payload.results?.[0] : undefined;
        if (hit) {
          const names = hit.address_components
            .flatMap((component) => [component.long_name, component.short_name])
            .map((value) => value.trim().toLowerCase())
            .filter(Boolean);
          return { label: hit.formatted_address, names: [...new Set(names)] };
        }
        console.warn(
          `Google reverse geocoding returned ${payload.status ?? "no status"}; falling back to OpenStreetMap.`,
        );
      }
    } catch (error) {
      console.error("Google reverse geocoding failed:", error);
    }
  }

  try {
    const url = new URL(NOMINATIM_REVERSE);
    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("zoom", "16");
    url.searchParams.set("addressdetails", "1");
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!response.ok) return null;

    const payload = (await response.json()) as {
      display_name?: string;
      address?: Record<string, string>;
    };
    const address = payload.address ?? {};
    const names = ADDRESS_NAME_KEYS.map((field) => address[field])
      .filter((value): value is string => Boolean(value))
      .map((value) => value.trim().toLowerCase());

    return {
      label: payload.display_name ?? `${latitude}, ${longitude}`,
      names: [...new Set(names)],
    };
  } catch (error) {
    console.error("Reverse geocoding failed:", error);
    return null;
  }
}
