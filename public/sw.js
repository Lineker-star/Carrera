/* Carreraa service worker: offline fallback, static asset caching, last-seen jobs, web push.
 * Hand-written (no build plugin) so it works with Turbopack; see docs/DECISIONS.md D-082. */
const VERSION = "v2";
const STATIC = `carrera-static-${VERSION}`;
const PAGES = `carrera-pages-${VERSION}`;
const OFFLINE_URLS = ["/fr/offline", "/en/offline"];
// pages worth reading again without a connection; everything else is network only
const CACHEABLE_PAGE =
  /^\/(fr|en)\/(dashboard|network|jobs(\/saved)?|learn|passport)?$/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll(OFFLINE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => ![STATIC, PAGES].includes(k))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// signing out must not leave the previous user's pages on a shared phone
self.addEventListener("message", (event) => {
  if (event.data === "clear-user-caches") event.waitUntil(caches.delete(PAGES));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/"))
    return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && CACHEABLE_PAGE.test(url.pathname)) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req, { cacheName: PAGES });
          if (cached) return cached;
          const lang = url.pathname.startsWith("/en") ? "/en" : "/fr";
          return (
            (await caches.match(`${lang}/offline`)) ||
            new Response("Offline", { status: 503 })
          );
        }),
    );
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(?:png|jpg|jpeg|webp|avif|svg|woff2|ico)$/.test(url.pathname)
  ) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req);
        const network = fetch(req)
          .then((res) => {
            if (res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || network;
      }),
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "Carreraa";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      tag: data.tag || undefined,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: data.url || "/" },
      vibrate: [80, 40, 80],
      renotify: Boolean(data.tag),
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(
    (event.notification.data && event.notification.data.url) || "/",
    self.location.origin,
  );
  if (target.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((list) => {
        for (const c of list) {
          if (new URL(c.url).origin === target.origin && "focus" in c) {
            c.navigate(target.href);
            return c.focus();
          }
        }
        return self.clients.openWindow(target.href);
      }),
  );
});
