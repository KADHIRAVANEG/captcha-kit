import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient } from "redis";
import { RedisChallengeStore, RedisRateLimiter } from "./index.js";
import { MathChallenge } from "../../math/src/math-challenge.js";

describe.skipIf(!process.env.REDIS_URL)("Redis integration (real server)", () => {
  const a = createClient({ url: process.env.REDIS_URL });
  const b = createClient({ url: process.env.REDIS_URL });
  const prefix = "captcha-kit:test:" + crypto.randomUUID() + ":";
  const commandsA = { sendCommand: (args: string[]) => a.sendCommand(args) };
  const commandsB = { sendCommand: (args: string[]) => b.sendCommand(args) };
  const storeA = new RedisChallengeStore(commandsA, prefix + "challenge:");
  const storeB = new RedisChallengeStore(commandsB, prefix + "challenge:");
  beforeAll(async () => {
    await Promise.all([a.connect(), b.connect()]);
  });
  afterAll(async () => {
    const keys = await a.keys(prefix + "*");
    if (keys.length) await a.del(keys);
    await Promise.all([a.quit(), b.quit()]);
  });

  it("allows exactly one validation across independent clients", async () => {
    const ca = new MathChallenge(storeA);
    const cb = new MathChallenge(storeB);
    const payload = await ca.generate();
    const answer = (await storeB.get(payload.token))!.answer as number;
    const results = await Promise.all(Array.from({ length: 30 }, (_, i) =>
      (i % 2 ? ca : cb).validate(payload.token, answer)));
    expect(results.filter(result => result.valid)).toHaveLength(1);
    expect(await storeA.get(payload.token)).toBeNull();
  });

  it("sets physical TTLs and expires challenges", async () => {
    await storeA.set("ttl", { type: "math", answer: 2, expiresAt: Date.now() + 100, attempts: 0 });
    expect(await a.pTTL(prefix + "challenge:ttl")).toBeGreaterThan(0);
    await new Promise(resolve => setTimeout(resolve, 120));
    expect(await storeB.consume("ttl")).toBeNull();
    await storeA.set("past", { type: "math", answer: 2, expiresAt: Date.now() - 1, attempts: 0 });
    expect(await storeA.get("past")).toBeNull();
  });

  it("enforces a shared sliding window under concurrency, resets, and isolates keys", async () => {
    const la = new RedisRateLimiter(commandsA, 3, 150, prefix + "limit:");
    const lb = new RedisRateLimiter(commandsB, 3, 150, prefix + "limit:");
    const replies = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? la : lb).check("one")));
    expect(replies.filter(Boolean)).toHaveLength(3);
    expect(await lb.check("two")).toBe(true);
    await lb.reset("one");
    expect(await la.check("one")).toBe(true);
    await new Promise(resolve => setTimeout(resolve, 170));
    expect(await lb.check("one")).toBe(true);
  });

  it("propagates Redis outages instead of allowing requests", async () => {
    const broken = { sendCommand: async () => { throw new Error("offline"); } };
    await expect(new RedisRateLimiter(broken, 2, 100).check("a")).rejects.toThrow("offline");
    await expect(new RedisChallengeStore(broken).consume("a")).rejects.toThrow("offline");
  });
});
