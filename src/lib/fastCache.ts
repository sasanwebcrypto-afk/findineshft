import crypto from "crypto";

interface CacheEntry<T> {
  value: T;
  etag: string;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 600;
const cacheStore = new Map<string, CacheEntry<unknown>>();
const inFlightStore = new Map<string, Promise<unknown>>();
const keyLockTail = new Map<string, Promise<void>>();

export function computeWeakEtag(payload: unknown): string {
  const serialized = typeof payload === "string" ? payload : JSON.stringify(payload);
  const hash = crypto
    .createHash("sha1")
    .update(serialized)
    .digest("base64url")
    .slice(0, 18);
  return `W/"${hash}"`;
}

export function isIfNoneMatchHit(
  ifNoneMatchHeader: string | null,
  etag: string
): boolean {
  if (!ifNoneMatchHeader) return false;
  const normTarget = etag.replace(/^W\//, "");
  return ifNoneMatchHeader
    .split(",")
    .map((part) => part.trim())
    .some(
      (part) =>
        part === "*" || part === etag || part.replace(/^W\//, "") === normTarget
    );
}

export function getCached<T>(
  key: string
): { value: T; etag: string } | undefined {
  const entry = cacheStore.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    cacheStore.delete(key);
    return undefined;
  }
  return { value: entry.value as T, etag: entry.etag };
}

export function setCached<T>(
  key: string,
  value: T,
  ttlMs: number,
  precomputedEtag?: string
): { value: T; etag: string } {
  const now = Date.now();
  if (cacheStore.size >= MAX_CACHE_ENTRIES) {
    for (const [k, v] of cacheStore.entries()) {
      if (v.expiresAt <= now) cacheStore.delete(k);
    }
    while (cacheStore.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = cacheStore.keys().next().value;
      if (oldestKey === undefined) break;
      cacheStore.delete(oldestKey);
    }
  }
  const etag = precomputedEtag || computeWeakEtag(value);
  cacheStore.delete(key);
  cacheStore.set(key, {
    value,
    etag,
    expiresAt: now + Math.max(100, ttlMs),
  });
  return { value, etag };
}

export function invalidateCache(keyOrPrefix: string, isPrefix = false): void {
  if (!isPrefix) {
    cacheStore.delete(keyOrPrefix);
    return;
  }
  for (const k of cacheStore.keys()) {
    if (k.startsWith(keyOrPrefix)) {
      cacheStore.delete(k);
    }
  }
}

export async function singleFlight<T>(
  key: string,
  fetcher: () => Promise<T>
): Promise<T> {
  const existing = inFlightStore.get(key);
  if (existing) {
    return existing as Promise<T>;
  }
  const promise = Promise.resolve()
    .then(fetcher)
    .finally(() => {
      if (inFlightStore.get(key) === promise) {
        inFlightStore.delete(key);
      }
    });
  inFlightStore.set(key, promise);
  return promise;
}

export async function withKeyLock<T>(
  key: string,
  fn: () => Promise<T>
): Promise<T> {
  const prevTail = keyLockTail.get(key) || Promise.resolve();
  let releaseCurrent: () => void = () => {};
  const nextTail = new Promise<void>((resolve) => {
    releaseCurrent = resolve;
  });
  const chained = prevTail.catch(() => undefined).then(() => nextTail);
  keyLockTail.set(key, chained);

  await prevTail.catch(() => undefined);
  try {
    return await fn();
  } finally {
    releaseCurrent();
    if (keyLockTail.get(key) === chained) {
      keyLockTail.delete(key);
    }
  }
}
