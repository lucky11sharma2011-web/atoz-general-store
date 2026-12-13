const TTL_MS = 5 * 60 * 1000; // 5-minute freshness TTL

interface CachedPayload<T> {
  ts: number;
  data: T;
}

export function readFreshCache<T>(key: string): { data: T | null; isFresh: boolean } {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { data: null, isFresh: false };
    const parsed = JSON.parse(raw) as CachedPayload<T>;
    if (!parsed || typeof parsed.ts !== 'number') {
      return { data: null, isFresh: false };
    }
    const isFresh = Date.now() - parsed.ts < TTL_MS;
    return { data: parsed.data, isFresh };
  } catch {
    return { data: null, isFresh: false };
  }
}

export function writeFreshCache<T>(key: string, data: T): void {
  try {
    const payload: CachedPayload<T> = { ts: Date.now(), data };
    localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}
