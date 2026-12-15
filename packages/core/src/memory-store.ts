import type { ChallengeStore, StoredChallenge } from "./challenge.js";

/**
 * Simple in-memory ChallengeStore for development/testing.
 * NOT suitable for multi-instance production deployments — use Redis
 * or a DB-backed store there instead.
 */
export class MemoryChallengeStore implements ChallengeStore {
  private store = new Map<string, StoredChallenge>();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    this.cleanupInterval = setInterval(() => this.cleanup(), 60000); // 1 minute
    this.cleanupInterval.unref?.();
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [token, entry] of this.store.entries()) {
      if (now >= entry.expiresAt) {
        this.store.delete(token);
      }
    }
  }

  async set(token: string, data: StoredChallenge): Promise<void> {
    this.store.set(token, data);
  }

  async get(token: string): Promise<StoredChallenge | null> {
    const entry = this.store.get(token) ?? null;
    if (entry && Date.now() >= entry.expiresAt) {
      this.store.delete(token);
      return entry; // still return it so validate() can report "expired" (not "invalid_token")
    }
    return entry;
  }

  async consume(token: string): Promise<StoredChallenge | null> {
    const entry = this.store.get(token) ?? null;
    this.store.delete(token);
    return entry;
  }

  dispose(): void {
    clearInterval(this.cleanupInterval);
  }

  async delete(token: string): Promise<void> {
    this.store.delete(token);
  }
}
