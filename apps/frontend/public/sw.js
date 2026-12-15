const CACHE_VERSION = "v5";
const SHELL_CACHE = `outflo-ssp-shell-${CACHE_VERSION}`;
const ASSET_CACHE = `outflo-ssp-assets-${CACHE_VERSION}`;
const API_CACHE = `outflo-ssp-api-${CACHE_VERSION}`;

const APP_SHELL_URLS = [
  "/offline",
  "/landing",
  "/login",
  "/register",
  "/app/dashboard",
  "/app/automation",
  "/app/leads",
  "/app/scraping",
  "/app/campaigns",
  "/app/sequences",
  "/app/ai",
  "/app/ai-providers",
  "/app/inbox",
  "/app/calendar",
  "/app/analytics",
  "/app/settings",
  "/app/team",
  "/app/billing",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

// Only the smallest possible shell is cached during install so the first
// paint is never blocked by warming every workspace route.
const CORE_SHELL_URLS = ["/offline", "/landing", "/login", "/register"];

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
  try {
    const resp = await fetch(url, { cache: "no-store", credentials: "include" });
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
  const validCaches = new Set([SHELL_CACHE, ASSET_CACHE, API_CACHE]);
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
        const routes = event.data.routes.filter((r) => !CORE_SHELL_URLS.includes(r));
        // Warm in small batches so the app stays responsive while offline assets fill in.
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
    // Cross-origin API read caching handled seamlessly by Axios offline-sync layer
    return;
  }

  // Never serve stale /api/ from SW unless handled cleanly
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

  // App router RSC fetches (? _rsc=...) -> Network-first with clean offline fallback
  if (req.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        try {
          const resp = await fetch(req);
          if (resp && resp.status === 200) {
            cache.put(req, resp.clone());
          }
          return resp;
        } catch {
          const cached = await cache.match(req);
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Document navigations -> Network-First (cache HTML shell on 200), fallback to cached route -> cached /offline
  if (req.mode === "navigate") {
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
          // Never impersonate /app/dashboard for a different route; show /offline cleanly
          const offlineFallback = await cache.match("/offline");
          return offlineFallback || new Response("Server Offline", { status: 503 });
        }
      })()
    );
  }
});
