import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryChallengeStore, RateLimiter, isExpired } from "./index.js";
import { MathChallenge } from "../../math/src/math-challenge.js";
import { TextChallenge } from "../../text/src/text-challenge.js";
import { SliderChallenge } from "../../slider/src/slider-challenge.js";
import { RotateChallenge } from "../../rotate/src/rotate-challenge.js";
import { ImageSelectChallenge } from "../../image-select/src/image-select-challenge.js";
import { OddOneOutChallenge } from "../../odd-one-out/src/odd-one-out-challenge.js";
import { DragDropChallenge } from "../../drag-drop/src/drag-drop-challenge.js";

afterEach(() => vi.useRealTimers());

describe("security boundaries", () => {
  it("allows exactly one concurrent validation", async () => {
    const store = new MemoryChallengeStore();
    const challenge = new MathChallenge(store);
    const payload = await challenge.generate();
    const answer = (await store.get(payload.token))!.answer as number;
    const results = await Promise.all(Array.from({ length: 20 }, () => challenge.validate(payload.token, answer)));
    expect(results.filter(result => result.valid)).toHaveLength(1);
    store.dispose();
  });

  it("rejects malformed answers without throwing and consumes each token", async () => {
    const store = new MemoryChallengeStore();
    const challenges = [
      new MathChallenge(store), new TextChallenge(store), new SliderChallenge(store),
      new RotateChallenge(store), new ImageSelectChallenge(store),
      new OddOneOutChallenge(store), new DragDropChallenge(store),
    ];
    for (const challenge of challenges) {
      for (const answer of [null, {}, [], "bad", { indices: null }, { placements: null }]) {
        const payload = await challenge.generate();
        // Deliberately simulate untyped HTTP input.
        await expect(challenge.validate(payload.token, answer as never)).resolves.toEqual({
          valid: false, reason: "incorrect_answer",
        });
        expect(await store.get(payload.token)).toBeNull();
      }
    }
    store.dispose();
  });

  it("rejects cross-type tokens and consumes them", async () => {
    const store = new MemoryChallengeStore();
    const payload = await new MathChallenge(store).generate();
    expect(await new TextChallenge(store).validate(payload.token, "answer")).toEqual({
      valid: false, reason: "invalid_token",
    });
    expect(await store.get(payload.token)).toBeNull();
    store.dispose();
  });

  it("expires at the exact deadline", async () => {
    vi.useFakeTimers();
    const store = new MemoryChallengeStore();
    const challenge = new MathChallenge(store);
    const payload = await challenge.generate({ ttlMs: 100 });
    vi.advanceTimersByTime(100);
    expect(isExpired(payload.expiresAt)).toBe(true);
    expect(await challenge.validate(payload.token, 1)).toEqual({ valid: false, reason: "expired" });
    store.dispose();
  });

  it("bounds generation options before rendering", async () => {
    const store = new MemoryChallengeStore();
    await expect(new MathChallenge(store).generate({ operators: [] })).rejects.toThrow(RangeError);
    await expect(new MathChallenge(store).generate({ ttlMs: Infinity })).rejects.toThrow(RangeError);
    await expect(new TextChallenge(store).generate({ charset: "" })).rejects.toThrow(RangeError);
    await expect(new TextChallenge(store).generate({ width: 100000 })).rejects.toThrow(RangeError);
    await expect(new SliderChallenge(store).generate({ pieceSize: 200 })).rejects.toThrow(RangeError);
    await expect(new RotateChallenge(store).generate({ minOffsetDeg: 181 })).rejects.toThrow(RangeError);
    await expect(new ImageSelectChallenge(store).generate({ minMatches: 5, maxMatches: 2 })).rejects.toThrow(RangeError);
    await expect(new OddOneOutChallenge(store).generate({ itemCount: NaN })).rejects.toThrow(RangeError);
    await expect(new DragDropChallenge(store).generate({ itemCount: 1.5 })).rejects.toThrow(RangeError);
    store.dispose();
  });

  it("limits a key until its window expires and supports reset", () => {
    vi.useFakeTimers();
    const limiter = new RateLimiter(2, 100);
    expect(limiter.check("a")).toBe(true);
    expect(limiter.check("a")).toBe(true);
    expect(limiter.check("a")).toBe(false);
    expect(limiter.check("b")).toBe(true);
    vi.advanceTimersByTime(100);
    expect(limiter.check("a")).toBe(true);
    limiter.reset("a");
    expect(limiter.check("a")).toBe(true);
    limiter.dispose();
    expect(() => new RateLimiter(0, 100)).toThrow(RangeError);
  });
});
