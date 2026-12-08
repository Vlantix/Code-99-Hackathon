/**
 * Shared Google Maps bootstrap. The script is fetched once per page and cached
 * on a module-level promise, so the incident map and the single-report map do
 * not each inject their own copy.
 */

export const GOOGLE_MAPS_MAP_ID =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "57efaf707fb70728560c85a3";

let mapsPromise: Promise<typeof google> | null = null;

export function loadGoogleMaps(apiKey: string): Promise<typeof google> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps needs a browser."));
  }
  if (window.google?.maps?.marker) return Promise.resolve(window.google);
  if (mapsPromise) return mapsPromise;

  mapsPromise = new Promise<typeof google>((resolve, reject) => {
    const existing = document.getElementById("civic-google-maps");
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.google?.maps?.marker) resolve(window.google);
        else reject(new Error("Google Maps did not initialise."));
      });
      return;
    }

    const script = document.createElement("script");
    script.id = "civic-google-maps";
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&libraries=marker`;
    script.onload = () => {
      if (window.google?.maps?.marker) resolve(window.google);
      else reject(new Error("Google Maps did not initialise."));
    };
    script.onerror = () => reject(new Error("Could not reach Google Maps."));
    document.head.appendChild(script);
  });

  return mapsPromise;
}
