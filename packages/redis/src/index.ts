import { createHash, randomUUID } from "node:crypto";
import { assertRange, isRecord } from "@captcha-kit/core";
import type { ChallengeStore, StoredChallenge } from "@captcha-kit/core";

/** Compatible with node-redis via { sendCommand: args => client.sendCommand(args) }. */
export interface RedisCommands {
  sendCommand(args: string[]): Promise<unknown>;
}

function namespace(prefix: string): void {
  if (typeof prefix !== "string" || prefix.length < 1 || prefix.length > 200) {
    throw new RangeError("Redis prefix must contain 1–200 characters");
  }
}

function decode(value: unknown): StoredChallenge | null {
  if (value === null) return null;
  if (typeof value !== "string") throw new TypeError("Redis client must return decoded strings");
  const data: unknown = JSON.parse(value);
  if (!isRecord(data) || typeof data.type !== "string" ||
      typeof data.expiresAt !== "number" || !Number.isSafeInteger(data.expiresAt) ||
      typeof data.attempts !== "number" || !Number.isSafeInteger(data.attempts) || data.attempts < 0 ||
      !Object.prototype.hasOwnProperty.call(data, "answer")) {
    throw new TypeError("Invalid stored challenge");
  }
  return data as unknown as StoredChallenge;
}

/** Redis 6.2+, shared by all application instances. Owns no connections. */
export class RedisChallengeStore implements ChallengeStore {
  constructor(private readonly client: RedisCommands, private readonly prefix = "captcha-kit:challenge:") {
    namespace(prefix);
  }

  async set(token: string, data: StoredChallenge): Promise<void> {
    // Validate before writing: adapter errors must never silently accept bad state.
    const serialized = JSON.stringify(data);
    decode(serialized);
    const ttl = data.expiresAt - Date.now();
    if (ttl <= 0) {
      await this.delete(token);
      return;
    }
    await this.client.sendCommand(["SET", this.prefix + token, serialized, "PX", String(ttl)]);
  }

  async get(token: string): Promise<StoredChallenge | null> {
    return decode(await this.client.sendCommand(["GET", this.prefix + token]));
  }

  async consume(token: string): Promise<StoredChallenge | null> {
    return decode(await this.client.sendCommand(["GETDEL", this.prefix + token]));
  }

  async delete(token: string): Promise<void> {
    await this.client.sendCommand(["DEL", this.prefix + token]);
  }
}

// One key per identity, Redis server time, bounded sorted-set size, atomic check
// and record. Denied requests don't extend the window or add entries.
const CHECK = `
redis.replicate_commands()
local clock = redis.call('TIME')
local now = tonumber(clock[1]) * 1000 + math.floor(tonumber(clock[2]) / 1000)
local window = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - window)
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[2]) then return 0 end
redis.call('ZADD', KEYS[1], now, ARGV[3])
redis.call('PEXPIRE', KEYS[1], window)
return 1
`;

/** Sliding-window limiter with the same allowed/denied behavior as RateLimiter. */
export class RedisRateLimiter {
  constructor(
    private readonly client: RedisCommands,
    private readonly maxHits: number,
    private readonly windowMs: number,
    private readonly prefix = "captcha-kit:limit:",
  ) {
    namespace(prefix);
    assertRange("maxHits", maxHits, 1, 1000000, true);
    assertRange("windowMs", windowMs, 1, 2147483647, true);
  }

  private key(identity: string): string {
    return this.prefix + createHash("sha256").update(identity).digest("hex");
  }

  async check(identity: string): Promise<boolean> {
    const reply = await this.client.sendCommand([
      "EVAL", CHECK, "1", this.key(identity),
      String(this.windowMs), String(this.maxHits), randomUUID(),
    ]);
    if (reply !== 0 && reply !== 1) throw new TypeError("Invalid Redis rate limit response");
    return reply === 1;
  }

  async reset(identity: string): Promise<void> {
    await this.client.sendCommand(["DEL", this.key(identity)]);
  }
}
