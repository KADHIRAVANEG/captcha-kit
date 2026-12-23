import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { snapshotBundle, snapshotRuntime } from "../../benchmarks/lib/assets.mjs";
import { imageInfo } from "../../benchmarks/lib/platform.mjs";
import { Sandbox } from "../../benchmarks/lib/sandbox.mjs";
import { Ledger } from "../../benchmarks/lib/records.mjs";
export const plan = JSON.parse(readFileSync("docs/evaluation/plan.v1.json", "utf8"));
export const scratch = () => mkdtempSync(join(tmpdir(), "captcha-bench-test-"));
export function manifest(slots = 1, stage = "single") {
  return { schemaVersion: 1, runId: randomUUID(), mode: "smoke", createdAt: new Date().toISOString(), sourceCommit: "fixture", sourceDirty: true,
    sourceDiffHash: "fixture", lockHash: "fixture", harnessHash: "fixture", solverFamily: "transport-fixture", solverVersion: "fixture", redisImage: "fixture",
    protocolId: "fixture", protocolHash: "fixture", protocolVersion: "1.0.0", image: "fixture", runtimeHash: "fixture", bundleHash: "fixture",
    hostNode: process.version, hostPlatform: "linux", cpuModel: "fixture", memoryBytes: 1, seed: "fixture", isolation: "fixture",
    schedule: Array.from({ length: slots }, (_, index) => ({ id: randomUUID(), group: "fixture", stage, configuration: "math.default", scenario: stage === "whole" ? "F0" : null, backend: stage === "whole" ? "memory-single-instance" : null, index })),
    limits: { cpuSeconds: 5, wallSeconds: 10, memoryMiB: 512, maxInputBytes: 8388608, maxOutputBytes: 8192 },
    stageCaps: { singleCpuSeconds: 100, singleWallSeconds: 100, wholeCpuSeconds: 100, wholeWallSeconds: 100 } };
}
export function ledgerFor(slots = 1, stage = "single") { return new Ledger(scratch(), manifest(slots, stage)); }
export const stage = { exceeded: () => false, remaining: () => ({ cpuSeconds: 10, wallSeconds: 10 }) };
export async function sandbox(t, overrides = {}, fixture = "probe") {
  const directory = scratch();
  snapshotBundle("benchmarks/fixtures/" + fixture, join(directory, "bundle"));
  snapshotRuntime(join(directory, "runtime"));
  const worker = new Sandbox({ image: imageInfo().id, bundle: join(directory, "bundle"), runtime: join(directory, "runtime"),
    limits: { cpuSeconds: 5, wallSeconds: 10, memoryMiB: 512, maxInputBytes: 8388608, maxOutputBytes: 8192, ...overrides } });
  t.after(() => worker.close());
  await worker.start();
  return worker;
}
