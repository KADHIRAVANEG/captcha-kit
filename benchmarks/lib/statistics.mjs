import assert from "node:assert/strict";
export function wilson(successes, n, z = 1.959963984540054) {
  assert.ok(Number.isInteger(n) && n > 0 && Number.isInteger(successes) && successes >= 0 && successes <= n);
  const p = successes / n, q = z * z, scale = 1 + q / n;
  const center = (p + q / (2 * n)) / scale;
  const radius = z * Math.sqrt(p * (1 - p) / n + q / (4 * n * n)) / scale;
  return { lower: Math.max(0, center - radius), upper: Math.min(1, center + radius) };
}
export function quantile(values, p) {
  assert.ok(values.length > 0 && p > 0 && p <= 1 && values.every(Number.isFinite));
  return [...values].sort((a, b) => a - b)[Math.ceil(values.length * p) - 1];
}
