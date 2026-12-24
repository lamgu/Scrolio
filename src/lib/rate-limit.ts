/**
 * Lightweight in-memory sliding-window backend rate limiter keyed by userId + action.
 * Protects AI evaluation & audio upload endpoints from rapid repeat bursts.
 */
interface Bucket {
  timestamps: number[];
}

declare global {
  // eslint-disable-next-line no-var
  var __scrolioRateBuckets: Map<string, Bucket> | undefined;
}

function getStore(): Map<string, Bucket> {
  if (!globalThis.__scrolioRateBuckets) {
    globalThis.__scrolioRateBuckets = new Map();
  }
  return globalThis.__scrolioRateBuckets;
}

export function checkUserRateLimit(input: {
  key: string;
  maxRequests: number;
  windowMs: number;
}): { allowed: boolean; retryAfterSeconds: number } {
  const store = getStore();
  const now = Date.now();
  const cutoff = now - input.windowMs;
  const bucket = store.get(input.key) || { timestamps: [] };

  const active = bucket.timestamps.filter((ts) => ts > cutoff);
  if (active.length >= input.maxRequests) {
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + input.windowMs - now) / 1000)
    );
    store.set(input.key, { timestamps: active });
    return { allowed: false, retryAfterSeconds };
  }

  active.push(now);
  store.set(input.key, { timestamps: active });
  return { allowed: true, retryAfterSeconds: 0 };
}
