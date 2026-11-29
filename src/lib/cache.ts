import { Redis } from "@upstash/redis";
import { markCacheHit, markCacheMiss } from "@/lib/observability/itinerary-timing";

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? Redis.fromEnv()
    : null;
const inFlight = new Map<string, Promise<unknown>>();

/**
 * Standardized Redis keys for a trip
 */
export function tripCacheKeys(tripId: string): string[] {
  return [
    `trip:${tripId}:dashboard`,
    `trip:${tripId}:itinerary`,
    `trip:${tripId}:money`,
    `trip:${tripId}:activity-log`,
    `trip:${tripId}:meta`,
    `trip:${tripId}`,
  ];
}

/**
 * Robust Cache-Aside pattern:
 * 1. Checks Redis cache.
 * 2. On hit, returns cached value.
 * 3. On miss or Redis failure, calls fetcher(), sets cache in background with TTL, and returns value.
 * 4. Never throws if Redis fails or times out.
 */
export async function getOrSetCache<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  if (!redis) {
    markCacheMiss();
    return fetcher();
  }

  const pending = inFlight.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  try {
    const cached = await redis.get<T>(key);
    if (cached !== null && cached !== undefined) {
      markCacheHit();
      return cached;
    }
  } catch (error) {
    // Non-blocking: log warning and continue to database
    console.warn(`[Cache Warning] Failed to read key "${key}":`, error);
  }

  markCacheMiss();

  const build = (async () => {
    const data = await fetcher();
    try {
      if (data !== null && data !== undefined) {
        const jitteredTtl = Math.max(1, Math.round(ttlSeconds * (0.9 + Math.random() * 0.2)));
        await redis.set(key, data, { ex: jitteredTtl });
      }
    } catch (error) {
      console.warn(`[Cache Warning] Failed to write key "${key}":`, error);
    }
    return data;
  })();
  inFlight.set(key, build);
  try {
    return await build;
  } finally {
    inFlight.delete(key);
  }
}

/**
 * Resilient cache invalidation:
 * Purges all related keys for a trip.
 * Wrapped in try/catch so Redis outages or rate limits never fail database transactions or mutations.
 */
export async function invalidateTripCache(tripId: string): Promise<void> {
  if (!redis) return;

  try {
    const keys = tripCacheKeys(tripId);
    await redis.del(...keys);
  } catch (error) {
    console.warn(`[Cache Warning] Failed to invalidate cache for trip "${tripId}":`, error);
  }
}
