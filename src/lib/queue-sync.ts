import { localDb } from "./local-queue";

async function syncRequest(body: BodyInit) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  try {
    return await fetch("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal, body });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function flushPendingMutations(): Promise<{ mutationId: string; error?: string; [key: string]: unknown }[]> {
  if (!localDb || !navigator.onLine) return [];
  const results: { mutationId: string; error?: string; [key: string]: unknown }[] = [];
  const pending = await localDb.mutations.where("status").equals("pending").sortBy("createdAt");
  for (const mutation of pending) {
    try {
      const response = await syncRequest(JSON.stringify({ type: mutation.type, payload: mutation.payload }));
      const body = await response.json() as Record<string, unknown>;
      if (!response.ok) {
        const error = typeof body.error === "string" ? body.error : "Sync request failed";
        const retryable = response.status === 401 || response.status === 408 || response.status === 429 || response.status >= 500;
        results.push({ mutationId: mutation.id, error });
        await localDb.mutations.update(mutation.id, {
          attempts: mutation.attempts + 1,
          status: !retryable || mutation.attempts >= 4 ? "failed" : "pending",
        });
        if (retryable) break;
        continue;
      }
      results.push({ mutationId: mutation.id, ...body });
      await localDb.mutations.delete(mutation.id);
    } catch (error) {
      results.push({ mutationId: mutation.id, error: error instanceof Error ? error.message : "Sync failed" });
      await localDb.mutations.update(mutation.id, { attempts: mutation.attempts + 1, status: mutation.attempts >= 4 ? "failed" : "pending" });
      break;
    }
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("routivity-sync"));
  return results;
}
