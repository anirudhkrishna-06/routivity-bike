const VERSION = "routivity-v4";
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;
const OFFLINE_URL = "/offline.html";

const PRECACHE_URLS = [OFFLINE_URL, "/site.webmanifest", "/icon.svg", "/icons/android-chrome-192x192.png", "/icons/android-chrome-512x512.png", "/icons/apple-touch-icon.png", "/favicon.ico"];
const isSameOrigin = (url) => url.origin === self.location.origin;
const isApiRequest = (url) => url.pathname.startsWith("/api/");
const isNextInternalRequest = (url) => url.pathname.startsWith("/_next/data/") || url.pathname.startsWith("/_next/server/") || url.pathname.startsWith("/__nextjs_");
const isStaticAsset = (request, url) => request.destination === "style" || request.destination === "script" || request.destination === "font" || request.destination === "image" || url.pathname.startsWith("/_next/static/") || /\.(?:css|js|mjs|woff2?|ttf|otf|png|jpg|jpeg|webp|svg|ico|json|lottie)$/i.test(url.pathname);

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") await cache.put(request, response.clone());
  return response;
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    const response = await Promise.race([fetch(request), new Promise((_, reject) => setTimeout(() => reject(new Error("offline")), 4500))]);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    const url = new URL(request.url);
    return (await cache.match(request)) || (url.pathname === "/" ? await cache.match(new Request(url.origin + "/")) : null) || (await caches.match(OFFLINE_URL));
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("routivity-") && !name.startsWith(VERSION)).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "CLEAR_USER_DATA") event.waitUntil(caches.delete(PAGE_CACHE));
});

self.addEventListener("sync", (event) => {
  if (event.tag !== "routivity-sync") return;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    clients.forEach((client) => client.postMessage({ type: "ROUTIVITY_SYNC" }));
  }));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (!isSameOrigin(url) || isApiRequest(url) || isNextInternalRequest(url)) return;
  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  } else if (isStaticAsset(request, url)) {
    event.respondWith(cacheFirst(request));
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  const data = event.data.json();
  event.waitUntil(self.registration.showNotification(data.title || "Routivity", { body: data.body || "You have an update from your trip.", icon: data.icon || "/icons/android-chrome-192x192.png", badge: data.badge || "/icons/android-chrome-192x192.png", data: { url: data.url || "/", ...(data.data || {}) } }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    const client = clients.find((item) => "focus" in item);
    if (client) { client.navigate(target); return client.focus(); }
    return self.clients.openWindow(target);
  }));
});
