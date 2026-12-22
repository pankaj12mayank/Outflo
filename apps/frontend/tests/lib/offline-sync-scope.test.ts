import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearOfflineSyncStorage,
  enqueueOfflineMutation,
  getOfflineQueue,
  isCacheableGetUrl,
  isQueueableMutationUrl,
  loadCachedGet,
  saveCachedGet,
} from '../../app/lib/offline-sync'

const CACHED_USER_KEY = 'outflo_cached_user_v1'

/**
 * Some jsdom/Node combinations used by the test runner do not expose
 * window.localStorage. The app code only needs the standard Storage API, so
 * provide a minimal in-memory implementation when it is missing.
 */
function ensureLocalStorage(): Storage {
  if (typeof window.localStorage !== 'undefined') return window.localStorage

  const store = new Map<string, string>()
  const storage = {
    get length() {
      return store.size
    },
    clear() {
      for (const key of Array.from(store.keys())) {
        store.delete(key)
        delete (storage as Record<string, unknown>)[key]
      }
    },
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem(key: string) {
      store.delete(key)
      delete (storage as Record<string, unknown>)[key]
    },
    setItem(key: string, value: string) {
      store.set(key, String(value))
      // Real Storage exposes every stored key as an enumerable own property,
      // which is what clearOfflineSyncStorage() iterates over.
      Object.defineProperty(storage, key, {
        configurable: true,
        enumerable: true,
        get: () => store.get(key) ?? null,
      })
    },
  }
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage })
  return storage as Storage
}

function signIn(user: Record<string, unknown>) {
  ensureLocalStorage().setItem(CACHED_USER_KEY, JSON.stringify(user))
}

describe('offline sync storage scope', () => {
  beforeEach(() => {
    ensureLocalStorage().clear()
  })

  it('does not leak cached reads between users or organizations', () => {
    signIn({ id: 'user-a', organization_id: 'org-a' })
    saveCachedGet('/api/v1/leads', { page: 1 }, { items: ['lead-a'] })

    signIn({ id: 'user-b', organization_id: 'org-b' })
    expect(loadCachedGet('/api/v1/leads', { page: 1 })).toBeNull()

    signIn({ id: 'user-a', organization_id: 'org-a' })
    expect(loadCachedGet('/api/v1/leads', { page: 1 })?.data).toEqual({ items: ['lead-a'] })
  })

  it('does not leak queued mutations between users', () => {
    signIn({ id: 'user-a', organization_id: 'org-a' })
    enqueueOfflineMutation({
      method: 'post',
      url: '/api/v1/leads',
      data: { email: 'a@example.com' },
    } as any)
    expect(getOfflineQueue()).toHaveLength(1)

    signIn({ id: 'user-b', organization_id: 'org-b' })
    expect(getOfflineQueue()).toHaveLength(0)
  })

  it('uses an anonymous scope when no user is cached', () => {
    saveCachedGet('/api/v1/campaigns', undefined, [{ id: 'campaign-1' }])
    expect(loadCachedGet('/api/v1/campaigns', undefined)?.data).toEqual([{ id: 'campaign-1' }])

    signIn({ id: 'user-a', organization_id: 'org-a' })
    expect(loadCachedGet('/api/v1/campaigns', undefined)).toBeNull()
  })

  it('clears every scoped cache and queue entry', () => {
    signIn({ id: 'user-a', organization_id: 'org-a' })
    saveCachedGet('/api/v1/leads', undefined, [])
    enqueueOfflineMutation({ method: 'post', url: '/api/v1/leads' } as any)

    signIn({ id: 'user-b', organization_id: 'org-b' })
    saveCachedGet('/api/v1/leads', undefined, [])

    clearOfflineSyncStorage()

    expect(window.localStorage.length).toBe(1)
    expect(window.localStorage.getItem(CACHED_USER_KEY)).not.toBeNull()
  })
})

describe('offline URL predicates', () => {
  it('only caches allow-listed workspace reads', () => {
    expect(isCacheableGetUrl('/api/v1/leads')).toBe(true)
    expect(isCacheableGetUrl('/api/v1/campaigns?status=active')).toBe(true)
    expect(isCacheableGetUrl('/api/v1/tasks')).toBe(false)

    expect(isCacheableGetUrl('/api/v1/auth/me')).toBe(false)
    expect(isCacheableGetUrl('/api/v1/system-owner-auth/me')).toBe(false)
    expect(isCacheableGetUrl('/api/v1/billing/invoices')).toBe(false)
    expect(isCacheableGetUrl('/api/v1/settings/profile')).toBe(false)
    expect(isCacheableGetUrl('')).toBe(false)
  })

  it('only queues mutations for allow-listed resources', () => {
    expect(isQueueableMutationUrl('/api/v1/leads/123')).toBe(true)
    expect(isQueueableMutationUrl('/api/v1/tasks')).toBe(true)
    expect(isQueueableMutationUrl('/api/v1/auth/login')).toBe(false)
    expect(isQueueableMutationUrl('/api/v1/system-owner/organizations')).toBe(false)
    expect(isQueueableMutationUrl('')).toBe(false)
  })
})
