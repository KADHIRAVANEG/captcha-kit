import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { auditRun } from "../../benchmarks/lib/audit.mjs";
import { sha256 } from "../../benchmarks/lib/assets.mjs";
import { Ledger, blankResult } from "../../benchmarks/lib/records.mjs";
import { manifest, scratch } from "./helpers.mjs";

test("artifact audit checks registration, results, and journal hash", () => {
  const directory = scratch(), spec = manifest(1);
  spec.sourceDirty = false;
  const plan = readFileSync("docs/evaluation/plan.v1.json");
  spec.protocolHash = sha256(plan);
  spec.protocolId = JSON.parse(plan).protocol_id;
  spec.bundleHash = spec.solverVersion = "fixture-bundle";
  spec.harnessHash = "fixture-harness";
  const ledger = new Ledger(directory, spec), id = spec.schedule[0].id;
  const startedAt = ledger.start(id);
  ledger.record({ ...blankResult(spec.runId, id), started: true, attempted: true, startedAt,
    endedAt: new Date().toISOString(), outcome: "rejected" });
  ledger.finalize({ cpuSeconds: 1, wallSeconds: 2 });
  writeFileSync(join(directory, "controls.json"), '[{"positive":true,"negative":true,"replay":true}]');
  writeFileSync(join(directory, "bundle-manifest.json"), JSON.stringify({ sha256: spec.bundleHash }));
  writeFileSync(join(directory, "harness-sources.json"), JSON.stringify({ sha256: spec.harnessHash }));
  assert.equal(auditRun(directory).attempted, 1);
  const eventPath = join(directory, "events.ndjson");
  chmodSync(eventPath, 0o600);
  writeFileSync(eventPath, readFileSync(eventPath, "utf8") + " ");
  assert.throws(() => auditRun(directory), /complete line|event hash/);
});
