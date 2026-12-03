// Service worker: push notifications + a small, SAFE cache.
//
// What is cached:   content-hashed build files (/_next/static/*) and icons.
//                   Their URLs change on every deploy, so they can never be stale.
// What is NOT:      pages, RSC payloads, API responses. Those are per-user and
//                   auth-dependent; caching them is what used to show old data
//                   after a deploy and let a signed-out user see signed-in pages.
//                   They always go to the network. If the network is down a
//                   generic offline page is shown (no user data in it).
//
// Bump CACHE_VERSION to drop every old cache on all devices.
const CACHE_VERSION = "v6";
const STATIC_CACHE = `xivago-static-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icons/app-icon-192.png", "/icons/app-icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== STATIC_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// The page asks for this on sign-out so nothing from the old session lingers.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "clear-caches") {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key)))));
  }
});

function isImmutableAsset(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Page loads: always fresh from the server (which also enforces login).
  // Only when the device is offline, show the offline page.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL).then((r) => r || Response.error())),
    );
    return;
  }

  // Hashed build files: cache-first, they never change under the same URL.
  if (isImmutableAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          }),
      ),
    );
  }
  // Everything else (API, RSC data, images): straight to the network, untouched.
});

// ── Web Push ────────────────────────────────────────────────────────────────
// Payload shape comes from packages/push sendWeb(): { title, body, url, tag }.

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "Xivago";
  const options = {
    body: data.body || "",
    icon: "/icons/app-icon-192.png",
    // Android draws badges from alpha only, so this must stay transparent.
    badge: "/icons/badge-96.png",
    data: { url: data.url || "/" },
    // Same tag replaces the previous notification (one per conversation, etc.)
    // and `renotify` still buzzes for the replacement.
    ...(data.tag ? { tag: data.tag, renotify: true } : {}),
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      // Tell open tabs so badges / the activity list refresh instantly.
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((windows) => windows.forEach((client) => client.postMessage({ type: "push", tag: data.tag || null }))),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin);

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      // Reuse an open app tab if there is one, otherwise open a new window.
      for (const client of windows) {
        if (new URL(client.url).origin === target.origin && "focus" in client) {
          return client.focus().then((focused) => (focused && "navigate" in focused ? focused.navigate(target.href) : focused));
        }
      }
      return self.clients.openWindow(target.href);
    }),
  );
});

// The browser can rotate a subscription; re-register the new one.
self.addEventListener("pushsubscriptionchange", (event) => {
  const options = event.oldSubscription && event.oldSubscription.options;
  if (!options) return;
  event.waitUntil(
    self.registration.pushManager.subscribe(options).then((subscription) =>
      fetch("/api/users/me/push-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ token: JSON.stringify(subscription), platform: "web" }),
      }),
    ),
  );
});
