const CACHE_VERSION = "v6";
const SHELL_CACHE = `outflo-ssp-shell-${CACHE_VERSION}`;
const ASSET_CACHE = `outflo-ssp-assets-${CACHE_VERSION}`;

// Public routes only. Authenticated app pages must never be written to disk:
// their HTML/RSC payloads can contain CRM, billing or admin data.
const PUBLIC_ROUTES = ["/offline", "/landing", "/login", "/register"];

const CORE_SHELL_URLS = [...PUBLIC_ROUTES];

function isPublicRoute(pathname) {
  return PUBLIC_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

async function cacheAssetsFromResponse(respClone) {
  const contentType = respClone.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) return;
  const html = await respClone.text();
  const assetMatches = html.match(/\/_next\/static\/[^"'\s<>)]+/g) || [];
  const uniqueAssets = [...new Set(assetMatches)];
  if (!uniqueAssets.length) return;

  const assetCache = await caches.open(ASSET_CACHE);
  await Promise.allSettled(
    uniqueAssets.map(async (assetUrl) => {
      const hit = await assetCache.match(assetUrl);
      if (hit) return;
      const assetResp = await fetch(assetUrl);
      if (assetResp && assetResp.ok) {
        await assetCache.put(assetUrl, assetResp);
      }
    })
  );
}

async function cachePageAndChunks(url) {
  if (!isPublicRoute(url)) return;
  try {
    // Public shell only: omit credentials so no signed-in variant is cached.
    const resp = await fetch(url, { cache: "no-store", credentials: "omit" });
    if (!resp || resp.status >= 400 || resp.redirected) return;
    const shellCache = await caches.open(SHELL_CACHE);
    await shellCache.put(url, resp.clone());
    await cacheAssetsFromResponse(resp.clone());
  } catch {
    // Non-fatal during install/warmup
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      // Cache /offline and every JS/CSS chunk it requires first so offline fallback never fails
      for (const url of CORE_SHELL_URLS) {
        await cachePageAndChunks(url);
      }
    })()
  );
  // Do not skipWaiting: the UI shows a "new version" prompt and reloads on demand.
});

self.addEventListener("activate", (event) => {
  const validCaches = new Set([SHELL_CACHE, ASSET_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !validCaches.has(k)).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (!event.data) return;
  if (event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }
  if (event.data.type === "WARM_APP_ROUTES" && Array.isArray(event.data.routes)) {
    event.waitUntil(
      (async () => {
        // Hard security filter: stale clients may still ask for /app or
        // /system-owner routes, but only public pages are ever warmed.
        const routes = event.data.routes.filter(
          (r) => typeof r === "string" && isPublicRoute(r) && !CORE_SHELL_URLS.includes(r)
        );
        for (let i = 0; i < routes.length; i += 4) {
          await Promise.allSettled(routes.slice(i, i + 4).map((r) => cachePageAndChunks(r)));
        }
      })()
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    // Cross-origin API read caching handled by the Axios offline-sync layer
    return;
  }

  // API responses are never cached by the service worker
  if (url.pathname.startsWith("/api/")) return;

  // Next.js static chunks, CSS, icons, fonts -> Cache-First with network fill
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const resp = await fetch(req);
          if (resp && resp.status === 200) {
            cache.put(req, resp.clone());
          }
          return resp;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // RSC payloads are never cached: they can contain authenticated app data.
  if (req.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    event.respondWith(fetch(req).catch(() => Response.error()));
    return;
  }

  // Document navigations
  if (req.mode === "navigate") {
    // Authenticated app pages: network-only, never written to a cache.
    if (!isPublicRoute(url.pathname)) {
      event.respondWith(
        fetch(req).catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          const offlineFallback = await cache.match("/offline");
          return offlineFallback || new Response("Server Offline", { status: 503 });
        })
      );
      return;
    }

    // Public routes -> Network-First (cache the public HTML shell on 200),
    // fallback to cached route -> cached /offline
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        try {
          const resp = await fetch(req);
          if (resp && resp.status === 200 && !resp.redirected) {
            await cache.put(url.pathname, resp.clone());
            cacheAssetsFromResponse(resp.clone()).catch(() => undefined);
          }
          return resp;
        } catch {
          const exact = await cache.match(req);
          if (exact) return exact;
          const byPath = await cache.match(url.pathname);
          if (byPath) return byPath;
          const offlineFallback = await cache.match("/offline");
          return offlineFallback || new Response("Server Offline", { status: 503 });
        }
      })()
    );
  }
});
