// Bump the cache name so activation removes pages cached by older workers.
const CACHE_NAME = "esumbong-v6";
const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/brand-emblem.png",
  "/icon-192.png",
  "/icon-512.png",
];

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    /\.(?:css|js|woff2?|png|jpg|jpeg|webp|svg|ico)$/.test(url.pathname)
  );
}

function isPublicShellResponse(response) {
  if (!response.ok || response.redirected) return false;
  const responseUrl = new URL(response.url);
  const cacheControl = response.headers.get("Cache-Control")?.toLowerCase() ?? "";
  return (
    responseUrl.origin === self.location.origin &&
    responseUrl.pathname === "/" &&
    !cacheControl.includes("private") &&
    !cacheControl.includes("no-store")
  );
}

async function clearPrivatePages() {
  const cache = await caches.open(CACHE_NAME);
  const requests = await cache.keys();
  await Promise.all(
    requests.map((request) => {
      const url = new URL(request.url);
      const isPublicShell = url.origin === self.location.origin && url.pathname === "/";
      const isAppShellAsset = url.origin === self.location.origin && APP_SHELL.includes(url.pathname);
      if (request.mode === "navigate" && !isPublicShell) {
        return cache.delete(request);
      }
      // Also remove legacy HTML entries whose request mode was not preserved.
      if (!isPublicShell && !isAppShellAsset && !isStaticAsset(url)) {
        return cache.delete(request);
      }
      return Promise.resolve(false);
    }),
  );
}

self.addEventListener("install", (event) => {
  // One missing optional asset must not fail the whole service worker
  // install, which would also make the app ineligible for installation.
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL.map(async (url) => {
            if (url !== "/") return cache.add(url);

            // The homepage is public, but validate redirects and cache headers
            // before storing it so install never captures a private destination.
            const response = await fetch(url, { cache: "no-store" });
            if (!isPublicShellResponse(response)) {
              throw new Error("The public app shell was not safe to cache.");
            }
            await cache.put(url, response);
          }),
        ),
      ),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "CLEAR_PRIVATE_PAGES") {
    event.waitUntil(clearPrivatePages());
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API responses or dynamic data.
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    // Only the public landing page is eligible for offline HTML caching.
    // Authenticated and other dynamic pages always go to the network and are
    // never looked up in Cache Storage.
    if (url.pathname !== "/" || url.search) return;

    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (isPublicShellResponse(response)) {
            const clone = response.clone();
            await caches.open(CACHE_NAME).then((cache) => cache.put("/", clone));
          }
          return response;
        })
        .catch(() => caches.open(CACHE_NAME).then((cache) => cache.match("/"))),
    );
    return;
  }

  if (isStaticAsset(url)) {
    // Stale-while-revalidate: non-hashed files (logos, icons, manifest) are
    // served instantly from cache but refreshed for the next visit, so a new
    // deploy never leaves an old brand asset pinned in the cache forever.
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response.status === 200) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});
