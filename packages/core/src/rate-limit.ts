/**
 * Minimal in-memory rate limiter — limits how many challenge attempts/generations
 * a given key (e.g. IP address) can make within a time window.
 * Swap for a Redis-backed limiter in production/multi-instance deployments.
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  private cleanupInterval: NodeJS.Timeout;

  constructor(
    private readonly maxHits: number,
    private readonly windowMs: number
  ) {
    if (!Number.isSafeInteger(maxHits) || maxHits < 1 ||
        !Number.isSafeInteger(windowMs) || windowMs < 1 || windowMs > 2147483647) {
      throw new RangeError("maxHits and windowMs must be positive integers within supported limits");
    }
    this.cleanupInterval = setInterval(() => this.cleanup(), windowMs);
    // don't block the event loop
    this.cleanupInterval.unref?.();
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, timestamps] of this.hits.entries()) {
      const valid = timestamps.filter((t) => now - t < this.windowMs);
      if (valid.length === 0) {
        this.hits.delete(key);
      } else {
        this.hits.set(key, valid);
      }
    }
  }

  /** Returns true if the request is allowed; false if the key is rate-limited. */
  check(key: string): boolean {
    const now = Date.now();
    const timestamps = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);

    if (timestamps.length >= this.maxHits) {
      this.hits.set(key, timestamps);
      return false;
    }

    timestamps.push(now);
    this.hits.set(key, timestamps);
    return true;
  }

  dispose(): void {
    clearInterval(this.cleanupInterval);
  }

  reset(key: string): void {
    this.hits.delete(key);
  }
}
