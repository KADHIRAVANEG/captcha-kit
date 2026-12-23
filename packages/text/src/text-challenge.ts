import { assertRange } from "@captcha-kit/core";
import sharp from "sharp";
import type { Challenge, ChallengePayload, ChallengeStore, ValidationResult } from "@captcha-kit/core";
import { randomFloat, randomInt } from "@captcha-kit/core";

import { generateToken, expiresAt, isExpired } from "@captcha-kit/core";

export interface TextChallengeOptions {
  /** Number of characters in the challenge text (default 6) */
  length?: number;
  /** Character set to draw from (default excludes ambiguous chars like 0/O, 1/l/I) */
  charset?: string;
  /** Challenge lifetime in ms (default 5 minutes) */
  ttlMs?: number;
  /** SVG canvas width/height in px */
  width?: number;
  height?: number;
}

const DEFAULT_CHARSET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

export class TextChallenge implements Challenge<string> {
  readonly type = "text";

  constructor(
    private readonly store: ChallengeStore,
    private readonly defaultOptions: TextChallengeOptions = {}
  ) {}

  async generate(options: TextChallengeOptions = {}): Promise<ChallengePayload> {
    const opts = { ...this.defaultOptions, ...options };
    const length = opts.length ?? 6;
    const charset = opts.charset ?? DEFAULT_CHARSET;
    const ttlMs = opts.ttlMs ?? 5 * 60 * 1000;
    const width = opts.width ?? 200;
    const height = opts.height ?? 70;

    assertRange("ttlMs", ttlMs, 1, 86400000, true);
    assertRange("length", length, 1, 64, true);
    assertRange("width", width, 32, 2048, true);
    assertRange("height", height, 32, 2048, true);
    if (typeof charset !== "string" || charset.length === 0 || charset.length > 256 || ([...charset].some(ch => /\s/.test(ch) || ch.charCodeAt(0) < 32))) {
      throw new RangeError("charset must contain 1–256 non-whitespace printable characters");
    }

    const text = this.randomText(length, charset);
    const svg = this.renderSvg(text, width, height);

    const token = generateToken();
    const expiry = expiresAt(ttlMs);

    await this.store.set(token, {
      type: this.type,
      answer: text.toLowerCase(),
      expiresAt: expiry,
      attempts: 0,
    });

    return {
      token,
      expiresAt: expiry,
      type: this.type,
      clientData: { image: "data:image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64"), width, height },
    };
  }

  async validate(token: string, answer: string): Promise<ValidationResult> {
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

    if (!(typeof answer === "string" && answer.length <= 256)) {
      return { valid: false, reason: "incorrect_answer" };
    }

    const submitted = answer.toLowerCase().trim();
    const correct = stored.answer === submitted;

    return correct ? { valid: true } : { valid: false, reason: "incorrect_answer" };
  }

  private randomText(length: number, charset: string): string {
    let out = "";
    for (let i = 0; i < length; i++) {
      out += charset[randomInt(0, charset.length)];
    }
    return out;
  }

  /**
   * Render distorted text as SVG: per-character rotation/offset jitter plus
   * noise lines/dots — no native canvas dependency required.
   */
  private renderSvg(text: string, width: number, height: number): string {
    const charWidth = width / (text.length + 1);
    const chars = text
      .split("")
      .map((ch, i) => {
        const x = charWidth * (i + 1);
        const y = height / 2 + this.jitter(6);
        const rotate = this.jitter(25);
        const fontSize = 26 + this.jitter(6);
        const fill = this.randomMutedColor();
        return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${fontSize.toFixed(
          1
        )}" fill="${fill}" text-anchor="middle" transform="rotate(${rotate.toFixed(
          1
        )} ${x.toFixed(1)} ${y.toFixed(1)})" font-family="monospace" font-weight="bold">${this.escapeXml(
          ch
        )}</text>`;
      })
      .join("");

    const noiseLines = Array.from({ length: 5 }, () => {
      const x1 = randomFloat() * width;
      const y1 = randomFloat() * height;
      const x2 = randomFloat() * width;
      const y2 = randomFloat() * height;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(
        1
      )}" stroke="${this.randomMutedColor()}" stroke-width="1" opacity="0.5" />`;
    }).join("");

    const noiseDots = Array.from({ length: 40 }, () => {
      const cx = randomFloat() * width;
      const cy = randomFloat() * height;
      return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="1" fill="${this.randomMutedColor()}" opacity="0.4" />`;
    }).join("");

    return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg"><rect width="${width}" height="${height}" fill="#f0f0f0" />${noiseLines}${noiseDots}${chars}</svg>`;
  }

  private jitter(range: number): number {
    return (randomFloat() - 0.5) * range;
  }

  private randomMutedColor(): string {
    const r = 40 + randomInt(0, 100);
    const g = 40 + randomInt(0, 100);
    const b = 40 + randomInt(0, 100);
    return `rgb(${r},${g},${b})`;
  }

  private escapeXml(ch: string): string {
    return ch.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
}
