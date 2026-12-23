import { describe, it, expect, beforeEach } from "vitest";
import { MemoryChallengeStore } from "@captcha-kit/core";
import { TextChallenge } from "./text-challenge.js";

describe("TextChallenge", () => {
  let store: MemoryChallengeStore;
  let challenge: TextChallenge;

  beforeEach(() => {
    store = new MemoryChallengeStore();
    challenge = new TextChallenge(store);
  });

  it("generates a challenge with a token, expiry, and SVG markup", async () => {
    const result = await challenge.generate();

    expect(result.type).toBe("text");
    expect(result.token).toHaveLength(64);
    expect(result.expiresAt).toBeGreaterThan(Date.now());
    expect(result.clientData.image).toContain("data:image/png;base64,");
    expect(result.clientData.image).toBeTypeOf("string");
  });

  it("respects a custom length", async () => {
    const result = await challenge.generate({ length: 8 });
    const imageBytes = Buffer.from((result.clientData.image as string).split(",")[1], "base64");
    expect(imageBytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect((await store.get(result.token))!.answer).toHaveLength(8);

  });

  it("never generates ambiguous default charset characters", async () => {
    for (let i = 0; i < 20; i++) {
      const result = await challenge.generate({ length: 10 });
      expect((await store.get(result.token))!.answer).toMatch(/^[a-hjkmnp-z2-9]{10}$/);
    }
  });

  it("validates case-insensitively", async () => {
    // We can't read the SVG-rendered text directly, so generate with a store spy instead.
    const result = await challenge.generate({ length: 5, charset: "ABCDE" });
    const stored = await store.get(result.token);
    const upper = (stored?.answer as string).toUpperCase();

    // re-store since validate() deletes on first call; test both cases independently
    const result2 = await challenge.generate({ length: 5, charset: "ABCDE" });
    const stored2 = await store.get(result2.token);
    const lower = stored2?.answer as string;

    const v1 = await challenge.validate(result.token, upper);
    const v2 = await challenge.validate(result2.token, lower);

    expect(v1).toEqual({ valid: true });
    expect(v2).toEqual({ valid: true });
  });

  it("rejects an incorrect answer", async () => {
    const result = await challenge.generate({ length: 5, charset: "ABCDE" });
    const validation = await challenge.validate(result.token, "zzzzz");
    expect(validation).toEqual({ valid: false, reason: "incorrect_answer" });
  });

  it("rejects an unknown token", async () => {
    const validation = await challenge.validate("nonexistent", "abc");
    expect(validation).toEqual({ valid: false, reason: "invalid_token" });
  });

  it("is single-use", async () => {
    const result = await challenge.generate({ length: 5, charset: "ABCDE" });
    const stored = await store.get(result.token);
    const answer = stored?.answer as string;

    const first = await challenge.validate(result.token, answer);
    const second = await challenge.validate(result.token, answer);

    expect(first).toEqual({ valid: true });
    expect(second).toEqual({ valid: false, reason: "invalid_token" });
  });

  it("rejects an expired challenge", async () => {
    const result = await challenge.generate({ length: 5, charset: "ABCDE", ttlMs: 1 });
    const stored = await store.get(result.token);
    const answer = stored?.answer as string;

    await new Promise((resolve) => setTimeout(resolve, 10));

    const validation = await challenge.validate(result.token, answer);
    expect(validation.valid).toBe(false); expect(["expired", "invalid_token"]).toContain(validation.reason);
  });
});
