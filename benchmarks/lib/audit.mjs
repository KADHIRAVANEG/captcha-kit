import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sha256 } from "./assets.mjs";
import { outcomes, validateRecord } from "./records.mjs";

const read = (directory, file) => readFileSync(join(directory, file));
export function auditRun(directory) {
  const manifestBytes = read(directory, "manifest.json");
  const manifest = validateRecord("manifest", JSON.parse(manifestBytes));
  const summary = validateRecord("summary", JSON.parse(read(directory, "summary.json")));
  const journal = read(directory, "events.ndjson");
  assert.ok(journal.length && journal.at(-1) === 10, "Event journal must end with a complete line");
  const events = journal.toString("utf8").trimEnd().split("\n").map(line => JSON.parse(line));
  assert.equal(events[0].event, "run_start");
  assert.equal(events[0].manifestHash, sha256(manifestBytes), "Registration hash mismatch");
  assert.equal(summary.manifestHash, sha256(manifestBytes), "Summary manifest hash mismatch");
  assert.equal(summary.eventsHash, sha256(journal), "Summary event hash mismatch");
  assert.equal(summary.runId, manifest.runId);
  assert.equal(summary.mode, manifest.mode);
  assert.equal(summary.planned, manifest.schedule.length);
  assert.equal(manifest.sourceDirty, false, "Published evaluation requires clean source");
  const protocol = readFileSync(new URL("../../docs/evaluation/plan.v1.json", import.meta.url));
  assert.equal(manifest.protocolHash, sha256(protocol), "Protocol plan changed");
  assert.equal(manifest.protocolId, JSON.parse(protocol).protocol_id);
  const bundle = JSON.parse(read(directory, "bundle-manifest.json"));
  assert.equal(manifest.bundleHash, bundle.sha256, "Solver bundle mismatch");
  assert.equal(manifest.solverVersion, bundle.sha256);
  const source = JSON.parse(read(directory, "harness-sources.json"));
  assert.equal(manifest.harnessHash, source.sha256, "Harness inventory mismatch");
  const controls = JSON.parse(read(directory, "controls.json"));
  assert.ok(controls.length && controls.every(entry => !entry.setupFailed && entry.positive !== false && entry.negative !== false && entry.replay !== false), "Controls failed");
  const schedule = new Map(manifest.schedule.map(slot => [slot.id, slot]));
  assert.equal(schedule.size, manifest.schedule.length, "Duplicate scheduled case");
  const starts = new Set(), results = new Map();
  for (const event of events.slice(1)) {
    if (event.event === "start") {
      assert.ok(schedule.has(event.caseId) && !starts.has(event.caseId), "Invalid case start");
      starts.add(event.caseId);
    } else if (event.event === "result") {
      const row = { ...event }; delete row.event;
      validateRecord("result", row);
      assert.ok(schedule.has(row.caseId) && !results.has(row.caseId), "Invalid case result");
      assert.equal(row.runId, manifest.runId);
      assert.equal(row.started, starts.has(row.caseId));
      assert.equal(row.outcome === "not_run", !row.started);
      if (row.outcome === "accepted" && schedule.get(row.caseId).stage === "whole") assert.equal(row.actions, 1);
      results.set(row.caseId, row);
    } else assert.fail("Unknown journal event");
  }
  assert.equal(results.size, schedule.size, "Missing final result");
  const rows = [...results.values()];
  assert.equal(summary.started, starts.size);
  assert.equal(summary.attempted, rows.filter(row => row.attempted).length);
  assert.equal(summary.finalized, starts.size);
  for (const outcome of outcomes) assert.equal(summary.counts[outcome], rows.filter(row => row.outcome === outcome).length, "Outcome count mismatch: " + outcome);
  const expectedSingle = manifest.mode === "evaluation" ? 7000 : null;
  const expectedWhole = manifest.mode === "evaluation" ? manifest.solverFamily === "task-baseline" ? 5600 : 0 : null;
  if (expectedSingle !== null) {
    assert.equal(manifest.schedule.filter(slot => slot.stage === "single").length, expectedSingle);
    assert.equal(manifest.schedule.filter(slot => slot.stage === "whole").length, expectedWhole);
  }
  const complete = summary.accountingComplete && summary.counts.not_run === 0 && summary.counts.infrastructure_error === 0 && rows.every(row => row.metrics.metricsComplete);
  assert.equal(summary.complete, complete);
  assert.equal(summary.protocolComplete, manifest.mode === "evaluation" && complete);
  return { runId: manifest.runId, sourceCommit: manifest.sourceCommit, family: manifest.solverFamily,
    planned: summary.planned, attempted: summary.attempted, accepted: summary.counts.accepted,
    complete: summary.protocolComplete, manifestHash: summary.manifestHash, eventsHash: summary.eventsHash };
}
