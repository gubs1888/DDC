self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          files.map((file) => new Request(file, { cache: "reload" })),
        ),
      ),
  );
});
self.addEventListener("message", (event) => {
  if (event.data === "activate") event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith("ddc-") && name !== cacheName)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const path =
    request.mode === "navigate" && !files.includes(url.pathname)
      ? "/index.html"
      : url.pathname;
  if (files.includes(path))
    event.respondWith(
      caches
        .open(cacheName)
        .then((cache) => cache.match(path))
        .then((response) => response || fetch(request)),
    );
});
