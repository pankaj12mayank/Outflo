"use client";

import type { AxiosInstance, InternalAxiosRequestConfig } from "axios";

const READ_CACHE_KEY = "outflo_offline_read_cache_v1";
const MUTATION_QUEUE_KEY = "outflo_offline_mutation_queue_v1";
const MAX_CACHE_ENTRIES = 80;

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

export function isCacheableGetUrl(url: string): boolean {
  if (!url) return false;
  const blocked = ["/auth/", "/system-owner-auth/", "/health", "/ready"];
  return !blocked.some((part) => url.includes(part));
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
    const raw = window.localStorage.getItem(READ_CACHE_KEY);
    const store: Record<string, CachedEntry> = raw ? JSON.parse(raw) : {};
    store[buildCacheKey(url, params)] = { data, savedAt: new Date().toISOString() };
    const keys = Object.keys(store);
    if (keys.length > MAX_CACHE_ENTRIES) {
      keys
        .sort((a, b) => store[a].savedAt.localeCompare(store[b].savedAt))
        .slice(0, keys.length - MAX_CACHE_ENTRIES)
        .forEach((k) => delete store[k]);
    }
    window.localStorage.setItem(READ_CACHE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedGet(url: string, params: unknown): CachedEntry | null {
  if (!isBrowser() || !isCacheableGetUrl(url)) return null;
  try {
    const raw = window.localStorage.getItem(READ_CACHE_KEY);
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
    const raw = window.localStorage.getItem(MUTATION_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setOfflineQueue(items: OfflineMutation[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(MUTATION_QUEUE_KEY, JSON.stringify(items));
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
  window.localStorage.removeItem(READ_CACHE_KEY);
  window.localStorage.removeItem(MUTATION_QUEUE_KEY);
  emitStateChange();
}
