"use client";

import type { AxiosInstance, InternalAxiosRequestConfig } from "axios";

const READ_CACHE_KEY = "outflo_offline_read_cache_v1";
const MUTATION_QUEUE_KEY = "outflo_offline_mutation_queue_v1";
const MAX_CACHE_ENTRIES = 80;

/**
 * Offline caches must never leak across users/orgs on a shared browser.
 * Every entry is namespaced by the signed-in identity.
 */
function currentScope(): string {
  if (!isBrowser()) return "anon";
  try {
    const raw = window.localStorage.getItem("outflo_cached_user_v1");
    if (raw) {
      const user = JSON.parse(raw);
      const org = user?.organization_id || user?.organization?.id || "noorg";
      const id = user?.id || user?._id || user?.email || "anon";
      return `${org}__${id}`.replace(/[^a-zA-Z0-9_@.-]/g, "_");
    }
  } catch {
    // fall through
  }
  return "anon";
}

function scopedKey(base: string): string {
  return `${base}::${currentScope()}`;
}

export interface OfflineMutation {
  id: string;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  url: string;
  data?: unknown;
  params?: unknown;
  createdAt: string;
  label: string;
}

interface CachedEntry {
  data: unknown;
  savedAt: string;
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function emitStateChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("outflo-offline-state"));
  }
}

function buildCacheKey(url: string, params?: unknown): string {
  const qs = params ? JSON.stringify(params) : "";
  return `${url}?${qs}`;
}

/**
 * Offline read cache is allowlist-only: a GET is persisted solely when its
 * path starts with one of these non-sensitive workspace prefixes.
 *
 * Allowed:
 *   /api/v1/leads           /api/v1/campaigns       /api/v1/sequences
 *   /api/v1/emails/inbox    /api/v1/emails/thread   /api/v1/meetings
 *   /api/v1/notifications   /api/v1/analytics       /api/v1/plans
 *   /api/v1/automation      /api/v1/ai/status       /api/v1/ai/models
 *   /api/v1/usage
 *
 * Never cached (checked first, even if an allowlist entry would match):
 *   /system-owner  /billing  /payments  /settings  /auth  /smtp
 *   /ai/providers  /team    /organizations
 */
const CACHEABLE_GET_PREFIXES = [
  "/api/v1/leads",
  "/api/v1/campaigns",
  "/api/v1/sequences",
  "/api/v1/emails/inbox",
  "/api/v1/emails/thread",
  "/api/v1/meetings",
  "/api/v1/notifications",
  "/api/v1/analytics",
  "/api/v1/plans",
  "/api/v1/automation",
  "/api/v1/ai/status",
  "/api/v1/ai/models",
  "/api/v1/usage",
];

const NEVER_CACHE_PREFIXES = [
  "/system-owner",
  "/billing",
  "/payments",
  "/settings",
  "/auth",
  "/smtp",
  "/ai/providers",
  "/team",
  "/organizations",
];

export function isCacheableGetUrl(url: string): boolean {
  if (!url) return false;
  const path = url.split("?")[0];
  // Denylist wins: credentials, billing, admin and org data never touch disk.
  if (NEVER_CACHE_PREFIXES.some((prefix) => path.includes(prefix))) return false;
  return CACHEABLE_GET_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}

export function isQueueableMutationUrl(url: string): boolean {
  if (!url) return false;
  const allowedPrefixes = [
    "/api/v1/leads",
    "/api/v1/campaigns",
    "/api/v1/sequences",
    "/api/v1/meetings",
    "/api/v1/tasks",
    "/api/v1/settings",
    "/api/v1/notifications",
  ];
  return allowedPrefixes.some((prefix) => url.startsWith(prefix));
}

function humanizeMutationLabel(method: string, url: string): string {
  if (url.includes("/leads")) return `${method} Lead update`;
  if (url.includes("/campaigns")) return `${method} Campaign change`;
  if (url.includes("/sequences")) return `${method} Sequence change`;
  if (url.includes("/meetings")) return `${method} Calendar event`;
  if (url.includes("/tasks")) return `${method} Task update`;
  if (url.includes("/settings")) return `${method} Settings update`;
  return `${method} ${url}`;
}

export function saveCachedGet(url: string, params: unknown, data: unknown): void {
  if (!isBrowser() || !isCacheableGetUrl(url)) return;
  try {
    const key = scopedKey(READ_CACHE_KEY);
    const raw = window.localStorage.getItem(key);
    const store: Record<string, CachedEntry> = raw ? JSON.parse(raw) : {};
    store[buildCacheKey(url, params)] = { data, savedAt: new Date().toISOString() };
    const keys = Object.keys(store);
    if (keys.length > MAX_CACHE_ENTRIES) {
      keys
        .sort((a, b) => store[a].savedAt.localeCompare(store[b].savedAt))
        .slice(0, keys.length - MAX_CACHE_ENTRIES)
        .forEach((k) => delete store[k]);
    }
    window.localStorage.setItem(key, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedGet(url: string, params: unknown): CachedEntry | null {
  if (!isBrowser() || !isCacheableGetUrl(url)) return null;
  try {
    const raw = window.localStorage.getItem(scopedKey(READ_CACHE_KEY));
    if (!raw) return null;
    const store: Record<string, CachedEntry> = JSON.parse(raw);
    return store[buildCacheKey(url, params)] || null;
  } catch {
    return null;
  }
}

export function getOfflineQueue(): OfflineMutation[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(scopedKey(MUTATION_QUEUE_KEY));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setOfflineQueue(items: OfflineMutation[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(scopedKey(MUTATION_QUEUE_KEY), JSON.stringify(items));
    emitStateChange();
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueOfflineMutation(config: InternalAxiosRequestConfig): OfflineMutation {
  const method = ((config.method || "POST").toUpperCase() as OfflineMutation["method"]);
  const url = String(config.url || "");
  let parsedData = config.data;
  if (typeof parsedData === "string") {
    try {
      parsedData = JSON.parse(parsedData);
    } catch {
      // Keep string payload
    }
  }
  const item: OfflineMutation = {
    id: `offline_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    method,
    url,
    data: parsedData,
    params: config.params,
    createdAt: new Date().toISOString(),
    label: humanizeMutationLabel(method, url),
  };
  const queue = getOfflineQueue();
  queue.push(item);
  setOfflineQueue(queue);
  return item;
}

export async function flushOfflineQueue(
  client: AxiosInstance
): Promise<{ synced: number; remaining: number }> {
  const queue = getOfflineQueue();
  if (!queue.length) return { synced: 0, remaining: 0 };
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { synced: 0, remaining: queue.length };
  }

  let synced = 0;
  const remaining: OfflineMutation[] = [];

  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i];
    try {
      await client.request({
        method: item.method,
        url: item.url,
        data: item.data,
        params: item.params,
        headers: { "X-Outflo-Offline-Replay": "1" },
      });
      synced += 1;
    } catch (err: any) {
      if (!err?.response) {
        // Still offline — preserve this and all subsequent items in order
        remaining.push(...queue.slice(i));
        break;
      }
      // Server returned 4xx (e.g. 409 duplicate) -> drop cleanly so queue unblocks
      if (err.response.status >= 400 && err.response.status < 500) {
        if ([401, 403, 408, 429].includes(err.response.status)) {
          // Session/rate-limit issues are transient: keep this and all later items.
          remaining.push(...queue.slice(i));
          break;
        }
        synced += 1;
      } else {
        remaining.push(item);
      }
    }
  }

  setOfflineQueue(remaining);
  return { synced, remaining: remaining.length };
}

export function clearOfflineSyncStorage(): void {
  if (!isBrowser()) return;
  try {
    const prefixes = [READ_CACHE_KEY, MUTATION_QUEUE_KEY];
    // Enumerate via the Storage API (length/key) instead of Object.keys so
    // this also works with minimal/embedded Storage implementations.
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key) keys.push(key);
    }
    keys
      .filter((k) => prefixes.some((prefix) => k === prefix || k.startsWith(`${prefix}::`)))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
  emitStateChange();
}
