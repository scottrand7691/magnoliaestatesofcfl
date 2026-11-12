const CACHE = "magnolia-shell-v5";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_serverFn") || url.pathname.endsWith("/magnolia-register.json")) return;
  const shell = req.mode === "navigate" || /\.(html|css|js)$/.test(url.pathname);
  event.respondWith((async () => {
    try {
      const fresh = await fetch(new Request(req, { cache: "no-store" }));
      if (fresh.ok && url.pathname.startsWith("/assets/") && !shell) {
        const cache = await caches.open(CACHE);
        cache.put(req, fresh.clone());
      }
      return fresh;
    } catch {
      const cached = await caches.match(req);
      if (cached) return cached;
      if (req.mode === "navigate") {
        const home = await caches.match("/");
        if (home) return home;
      }
      throw new Error("offline");
    }
  })());
});
