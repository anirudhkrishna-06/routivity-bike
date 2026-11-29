import { AsyncLocalStorage } from "node:async_hooks";

type CacheState = "hit" | "miss" | "none";

type TimingState = {
  startedAt: number;
  firstDbQueryAt?: number;
  dbMs: number;
  queries: number;
  cache: CacheState;
};

const storage = new AsyncLocalStorage<TimingState>();

export function recordDbQuery() {
  const state = storage.getStore();
  if (state) {
    state.queries += 1;
    state.firstDbQueryAt ??= performance.now();
  }
}

export function markCacheHit() {
  const state = storage.getStore();
  if (state) state.cache = "hit";
}

export function markCacheMiss() {
  const state = storage.getStore();
  if (state && state.cache !== "hit") state.cache = "miss";
}

export async function withItineraryTiming(
  handler: () => Promise<Response>,
): Promise<Response> {
  const state: TimingState = {
    startedAt: performance.now(),
    dbMs: 0,
    queries: 0,
    cache: "none",
  };

  const response = await storage.run(state, handler);
  const totalMs = performance.now() - state.startedAt;
  state.dbMs = state.firstDbQueryAt
    ? performance.now() - state.firstDbQueryAt
    : 0;
  const headers = new Headers(response.headers);
  headers.set(
    "Server-Timing",
    `db;dur=${state.dbMs.toFixed(1)}, cache;desc="${state.cache}", q;desc="${state.queries}"`,
  );
  headers.set("Cache-Control", "private, no-cache");

  console.info(
    JSON.stringify({
      event: "itinerary_request",
      dbMs: Number(state.dbMs.toFixed(1)),
      cache: state.cache,
      queries: state.queries,
      totalMs: Number(totalMs.toFixed(1)),
    }),
  );

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

