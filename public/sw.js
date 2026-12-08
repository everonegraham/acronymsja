const CACHE_NAME = "acronyms-ja-v1";
const PRECACHE_URLS = [
  "/",
  "/games",
  "/games/daily",
  "/games/quiz",
  "/games/guess",
  "/about",
  "/manifest.webmanifest",
  "/icon.svg",
  "/apple-icon",
  "/api/acronyms.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;

  // Content-hashed Next.js static assets: cache-first.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok && response.status === 200) {
            const clone = response.clone();
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(request, clone);
            } catch {
              // Ignore storage quota or cache write failures.
            }
          }
          return response;
        } catch {
          return Response.error();
        }
      })(),
    );
    return;
  }

  // Page navigations: network-first, updating cache by pathname so /?id=nht updates "/".
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok && response.status === 200) {
            const clone = response.clone();
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(url.pathname, clone);
            } catch {
              // Ignore storage quota or cache write failures.
            }
          }
          return response;
        } catch {
          const cached =
            (await caches.match(request, { ignoreSearch: true })) ||
            (await caches.match(url.pathname)) ||
            (await caches.match("/"));
          return cached || Response.error();
        }
      })(),
    );
    return;
  }

  // Other same-origin GETs (RSC payloads, icons, manifest, /api/acronyms.json):
  // network-first with cache fallback.
  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.status === 200) {
          const clone = response.clone();
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, clone);
          } catch {
            // Ignore storage quota or cache write failures.
          }
        }
        return response;
      } catch {
        const cached = await caches.match(request);
        return cached || Response.error();
      }
    })(),
  );
});
