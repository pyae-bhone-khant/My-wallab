const CACHE_NAME = "wallet-offline-v3";
const OFFLINE_PAGE = "/offline";
const STATIC_PREFIX = "/_next/static/";

// Precache the offline fallback page — it is a self-contained recorder that
// works without any server. Never cache auth pages or financial API responses.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.add(OFFLINE_PAGE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Navigation requests: network first, offline fallback page on failure.
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match(OFFLINE_PAGE).then((r) => r ?? Response.error())
      )
    );
    return;
  }

  // Hashed build assets are immutable and contain no private data — cache
  // them so the offline page can hydrate and function without connectivity.
  if (url.pathname.startsWith(STATIC_PREFIX)) {
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ??
          fetch(event.request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return response;
          })
      )
    );
  }
  // All other requests (API, auth, etc.) pass through — no caching of private data
});
