const CACHE_NAME = "atlas-pages-entry-v1";
const FILES = [
  "./",
  "./index.html",
  "./atlas-natural/",
  "./atlas-natural/index.html",
  "./atlas-natural/manifest.json",
  "./atlas-natural/service-worker.js",
  "./atlas-natural/css/style.css",
  "./atlas-natural/css/responsive.css",
  "./atlas-natural/css/forms.css",
  "./atlas-natural/css/catalog.css",
  "./atlas-natural/css/print.css",
  "./atlas-natural/js/utils.js",
  "./atlas-natural/js/database.js",
  "./atlas-natural/js/app.js",
  "./atlas-natural/assets/icons/atlas-natural.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME && !key.startsWith("atlas-natural-"))
        .map(key => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      }).catch(async () =>
        (await caches.match(event.request)) ||
        (await caches.match("./atlas-natural/index.html")) ||
        (await caches.match("./index.html"))
      )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached =>
      cached || fetch(event.request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
    )
  );
});
