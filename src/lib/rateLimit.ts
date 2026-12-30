/**
 * Fixed-window limiter kept in memory. Each server instance counts on its own, so this slows
 * abuse down but does not cap total cost. Set a rate limit rule in the Vercel Firewall as well.
 */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (key: string, now = Date.now()): boolean => {
    for (const [k, h] of hits) if (h.resetAt <= now) hits.delete(k);
    const hit = hits.get(key) ?? { count: 0, resetAt: now + windowMs };
    hits.set(key, hit);
    return ++hit.count <= limit;
  };
}
