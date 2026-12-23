import { assertRange } from "@captcha-kit/core";
import type { Challenge, ChallengePayload, ChallengeStore, ValidationResult } from "@captcha-kit/core";
import { randomInt } from "@captcha-kit/core";

import { generateToken, expiresAt, isExpired } from "@captcha-kit/core";

export interface MathChallengeOptions {
  /** Max value for each operand (default 10) */
  maxOperand?: number;
  /** Allowed operators (default ["+", "-"]) */
  operators?: Array<"+" | "-" | "*">;
  /** Challenge lifetime in ms (default 5 minutes) */
  ttlMs?: number;
}

export class MathChallenge implements Challenge<number> {
  readonly type = "math";

  constructor(
    private readonly store: ChallengeStore,
    private readonly defaultOptions: MathChallengeOptions = {}
  ) {}

  async generate(options: MathChallengeOptions = {}): Promise<ChallengePayload> {
    const opts = { ...this.defaultOptions, ...options };
    const maxOperand = opts.maxOperand ?? 10;
    const operators = opts.operators ?? ["+", "-"];
    const ttlMs = opts.ttlMs ?? 5 * 60 * 1000;

    assertRange("ttlMs", ttlMs, 1, 86400000, true);
    assertRange("maxOperand", maxOperand, 1, 1000000, true);
    if (!Array.isArray(operators) || operators.length === 0 || operators.some(op => !["+", "-", "*"].includes(op))) {
      throw new RangeError("operators must be a nonempty array of +, -, or *");
    }

    const a = randomInt(0, maxOperand) + 1;
    const b = randomInt(0, maxOperand) + 1;
    const operator = operators[randomInt(0, operators.length)];

    const answer = this.computeAnswer(a, b, operator);
    const token = generateToken();
    const expiry = expiresAt(ttlMs);

    await this.store.set(token, { type: this.type, answer, expiresAt: expiry, attempts: 0 });

    return {
      token,
      expiresAt: expiry,
      type: this.type,
      clientData: { question: `${a} ${operator} ${b}` },
    };
  }

  async validate(token: string, answer: number): Promise<ValidationResult> {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return { valid: false, reason: "invalid_token" };
    }
    const stored = await this.store.consume(token);

    if (!stored) {
      return { valid: false, reason: "invalid_token" };
    }
    if (stored.type !== this.type) {
      return { valid: false, reason: "invalid_token" };
    }

    if (isExpired(stored.expiresAt)) {
      return { valid: false, reason: "expired" };
    }

    if (!(typeof answer === "number" && Number.isFinite(answer))) {
      return { valid: false, reason: "incorrect_answer" };
    }

    const correct = stored.answer === answer;

    return correct ? { valid: true } : { valid: false, reason: "incorrect_answer" };
  }

  private computeAnswer(a: number, b: number, operator: "+" | "-" | "*"): number {
    switch (operator) {
      case "+":
        return a + b;
      case "-":
        return a - b;
      case "*":
        return a * b;
    }
  }
}
