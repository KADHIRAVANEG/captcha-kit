import { randomBytes } from "node:crypto";

/** Generate a cryptographically secure random token. */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}

/** Compute an expiration timestamp `ttlMs` milliseconds from now. */
export function expiresAt(ttlMs: number): number {
  return Date.now() + ttlMs;
}

/** Check whether a stored expiry timestamp has passed. */
export function isExpired(expiresAtMs: number): boolean {
  return Date.now() >= expiresAtMs;
}

/** Returns a cryptographically secure random float in [0, 1) */
export function randomFloat(): number {
  return randomBytes(4).readUInt32LE(0) / 0x100000000;
}

/** Returns a cryptographically secure random integer in [min, max) */
export function randomInt(min: number, max: number): number {
  return min + Math.floor(randomFloat() * (max - min));
}

/** In-place Fisher-Yates shuffle using cryptographically secure randomness */
export function shuffle<T>(arr: T[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
