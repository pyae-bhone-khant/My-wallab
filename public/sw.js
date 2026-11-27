const CACHE_NAME = "wallet-offline-v1";
const OFFLINE_PAGE = "/offline";

// Only cache the offline fallback page — never cache auth or financial API responses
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
  // Only intercept navigation requests for the offline fallback
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match(OFFLINE_PAGE).then((r) => r ?? Response.error())
      )
    );
  }
  // All other requests (API, assets, etc.) pass through — no caching of private data
});
