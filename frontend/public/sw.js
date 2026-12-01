const CACHE_NAME = "ams-pwa-cache-v2";
const STATIC_ASSETS = [
  "/favicon.svg",
  "/vite.svg"
];

// Install Event: Cache minimal icons & activate immediately
self.addEventListener("install", (event) => {
  console.log("[Service Worker] Installing PWA Service Worker v2...");
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate Event: Delete all old caches (including ams-pwa-cache-v1)
self.addEventListener("activate", (event) => {
  console.log("[Service Worker] Activating Service Worker v2...");
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log("[Service Worker] Deleting old cache:", cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Skip cross-origin requests
  if (url.origin !== self.location.origin) return;

  // NEVER cache auth/health endpoints — always hit the live backend
  if (url.pathname.startsWith("/api/auth/") || url.pathname === "/api/health") {
    event.respondWith(fetch(event.request));
    return;
  }

  // API requests: Network first, fallback to offline cache only when network fails
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (event.request.method === "GET" && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          if (event.request.method === "GET") {
            return caches.match(event.request).then((cachedResponse) => {
              if (cachedResponse) return cachedResponse;
              return new Response(JSON.stringify({ error: "Offline mode: Data tidak tersedia dalam cache." }), {
                status: 503,
                headers: { "Content-Type": "application/json" }
              });
            });
          }
          return new Response(JSON.stringify({ error: "Offline mode: Permintaan disimpan ke antrean offline." }), {
            status: 503,
            headers: { "Content-Type": "application/json" }
          });
        })
    );
    return;
  }

  // HTML navigation requests ("/", "/index.html", SPA routes): ALWAYS Network-First
  if (event.request.mode === "navigate" || url.pathname === "/" || url.pathname === "/index.html") {
    event.respondWith(
      fetch(event.request, { cache: "no-store" })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put("/index.html", responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  // Hashed static assets (/assets/...): Cache first, fallback to network
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && event.request.method === "GET") {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      });
    })
  );
});
