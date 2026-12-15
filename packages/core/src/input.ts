/** Bound configuration before allocating images or challenge state. */
export function assertRange(name: string, value: number, min: number, max: number, integer = false): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max ||
      (integer && !Number.isSafeInteger(value))) {
    throw new RangeError(name + " must be " + (integer ? "an integer" : "a number") + " between " + min + " and " + max);
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
