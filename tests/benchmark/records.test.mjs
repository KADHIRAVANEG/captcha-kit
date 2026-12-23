import { test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, chmodSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Ledger, blankResult, validateRecord } from "../../benchmarks/lib/records.mjs";
import { snapshotBundle } from "../../benchmarks/lib/assets.mjs";
import { scheduleSmoke } from "../../benchmarks/lib/runner.mjs";
import { wilson, quantile } from "../../benchmarks/lib/statistics.mjs";
import { ledgerFor, scratch, plan } from "./helpers.mjs";

test("all scheduled IDs receive exactly one result, with explicit unstarted slots", () => {
  const ledger = ledgerFor(3);
  const [a, b] = ledger.manifest.schedule;
  const startedAt = ledger.start(a.id);
  const row = { ...blankResult(ledger.manifest.runId, a.id), started: true, startedAt, endedAt: new Date().toISOString(), attempted: true, outcome: "abstained" };
  ledger.record(row);
  assert.throws(() => ledger.record(row), /duplicate/);
  ledger.start(b.id);
  const summary = ledger.finalize({ cpuSeconds: 1, wallSeconds: 1 });
  assert.equal(summary.counts.abstained, 1);
  assert.equal(summary.counts.infrastructure_error, 1);
  assert.equal(summary.counts.not_run, 1);
  assert.equal(summary.complete, false);
  assert.equal(summary.protocolComplete, false);
});

test("closed schemas reject secret/answer fields, forged actions, and invalid outcomes", () => {
  const ledger = ledgerFor(1, "whole"), id = ledger.manifest.schedule[0].id;
  const row = blankResult(ledger.manifest.runId, id);
  assert.throws(() => validateRecord("result", { ...row, token: "private" }), /unexpected field/);
  assert.throws(() => validateRecord("result", { ...row, reason: "private answer" }), /enum/);
  assert.throws(() => validateRecord("result", { ...row, metrics: { ...row.metrics, answer: 4 } }), /unexpected field/);
  assert.throws(() => validateRecord("result", { ...row, outcome: "success-ish" }), /enum/);
  const startedAt = ledger.start(id);
  assert.throws(() => ledger.record({ ...row, started: true, startedAt, endedAt: new Date().toISOString(), attempted: true, submissions: 1, outcome: "accepted", actions: 0 }), /exactly once/);
});

test("registered manifest tampering is detected", () => {
  const ledger = ledgerFor();
  const path = join(ledger.directory, "manifest.json");
  chmodSync(path, 0o600);
  appendFileSync(path, " ");
  assert.throws(() => ledger.finalize({ cpuSeconds: 0, wallSeconds: 0 }), /Manifest changed/);
  assert.throws(() => Ledger.recover(ledger.directory), /hash changed/);
});

test("crash recovery retains partial journals and never fabricates missing CPU data", () => {
  const ledger = ledgerFor(2);
  ledger.start(ledger.manifest.schedule[0].id);
  appendFileSync(ledger.events, '{"event":"res');
  const summary = Ledger.recover(ledger.directory);
  assert.equal(summary.counts.infrastructure_error, 1);
  assert.equal(summary.counts.not_run, 1);
  assert.equal(summary.accountingComplete, false);
  assert.equal(summary.stageCpuSeconds, null);
  assert.equal(summary.complete, false);
  assert.ok(readdirSync(ledger.directory).some(name => name.startsWith("interrupted-journal-")));
  assert.throws(() => Ledger.recover(ledger.directory), /cannot be recovered/);
});

test("bundle snapshot refuses symlinks and hidden host configuration", () => {
  const source = scratch();
  writeFileSync(join(source, "main.mjs"), "export const solve=()=>null;");
  symlinkSync("/etc/passwd", join(source, "host"));
  assert.throws(() => snapshotBundle(source, join(scratch(), "bundle")), /symlinks/);
  const hidden = scratch();
  writeFileSync(join(hidden, "main.mjs"), "");
  writeFileSync(join(hidden, ".env"), "not-a-secret");
  assert.throws(() => snapshotBundle(hidden, join(scratch(), "bundle")), /Hidden/);
});

test("smoke schedule has all 14 configurations and 56 flow slots; no full-evaluation claim", () => {
  const schedule = scheduleSmoke(plan);
  assert.equal(schedule.filter(slot => slot.stage === "single").length, 14);
  assert.equal(schedule.filter(slot => slot.stage === "whole").length, 56);
  assert.equal(new Set(schedule.map(slot => slot.id)).size, 70);
  const groups = schedule.map(slot => slot.group);
  assert.deepEqual(groups, scheduleSmoke(plan).map(slot => slot.group));
  assert.throws(() => scheduleSmoke(plan, { cases: 0 }));
});

test("Wilson boundaries and nearest-rank quantiles match fixed reference cases", () => {
  assert.ok(Math.abs(wilson(0, 100).upper - 0.0369934982) < 1e-9);
  assert.ok(wilson(0, 100).lower < 1e-12);
  assert.ok(Math.abs(wilson(100, 100).lower - 0.9630065018) < 1e-9);
  assert.ok(Math.abs(wilson(50, 100).lower - 0.4038315304) < 1e-9);
  assert.throws(() => wilson(1, 0));
  assert.equal(quantile([3, 1, 2], 0.95), 3);
  assert.equal(quantile([3, 1, 2], 0.5), 2);
  assert.ok(readFileSync("docs/evaluation/protocol.md", "utf8").includes("Wilson"));
});
