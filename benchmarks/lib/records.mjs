import assert from "node:assert/strict";
import { appendFileSync, chmodSync, readFileSync, writeFileSync, existsSync, truncateSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { sha256 } from "./assets.mjs";

export const outcomes = ["accepted", "rejected", "timeout", "solver_error", "abstained", "rate_limited", "expired", "infrastructure_error", "not_run"];
export function validateShape(value, schema, path = "record") {
  if (schema.const !== undefined) assert.deepEqual(value, schema.const, path + " const");
  if (schema.enum) assert.ok(schema.enum.includes(value), path + " enum");
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const valid = types.some(type => type === "null" ? value === null : type === "array" ? Array.isArray(value) :
      type === "object" ? value !== null && typeof value === "object" && !Array.isArray(value) :
      type === "integer" ? Number.isSafeInteger(value) : type === "number" ? typeof value === "number" && Number.isFinite(value) : typeof value === type);
    assert.ok(valid, path + " type");
  }
  if (schema.minimum !== undefined) assert.ok(value >= schema.minimum, path + " minimum");
  if (schema.minLength !== undefined) assert.ok(value.length >= schema.minLength, path + " length");
  if (Array.isArray(value) && schema.items) value.forEach((item, i) => validateShape(item, schema.items, path + "[" + i + "]"));
  if (schema.properties) {
    for (const key of schema.required) assert.ok(Object.hasOwn(value, key), path + " missing " + key);
    for (const key of Object.keys(value)) {
      assert.ok(Object.hasOwn(schema.properties, key), path + " unexpected field " + key);
      validateShape(value[key], schema.properties[key], path + "." + key);
    }
  }
  return value;
}
export function validateRecord(kind, value) {
  const schema = JSON.parse(readFileSync(new URL("../schemas/" + kind + ".schema.json", import.meta.url), "utf8"));
  return validateShape(value, schema);
}
export function blankResult(runId, caseId) {
  return { schemaVersion: 1, runId, caseId, outcome: "not_run", started: false, attempted: false,
    startedAt: null, endedAt: null, httpStatuses: [],
    metrics: { cpuSeconds: 0, wallSeconds: 0, peakBytes: 0, metricsComplete: true }, elapsedSeconds: 0,
    generationSeconds: 0, validationSeconds: 0, payloadBytes: 0, cookieJars: 0, generations: 0, submissions: 0, apiRequests: 0,
    rateLimited: 0, waitSeconds: 0, actions: 0, firstAttemptAccepted: false, finalType: null, reason: null };
}
export class Ledger {
  constructor(directory, manifest) {
    validateRecord("manifest", manifest);
    this.manifest = manifest;
    this.directory = directory;
    this.schedule = new Map(manifest.schedule.map(slot => [slot.id, slot]));
    assert.equal(this.schedule.size, manifest.schedule.length, "Duplicate scheduled case IDs");
    assert.ok(this.schedule.size > 0, "Empty schedule");
    this.results = new Map();
    this.started = new Set();
    this.startedTimes = new Map();
    const bytes = JSON.stringify(manifest, null, 2) + "\n";
    this.manifestHash = sha256(bytes);
    writeFileSync(join(directory, "manifest.json"), bytes, { flag: "wx", mode: 0o444 });
    this.events = join(directory, "events.ndjson");
    writeFileSync(this.events, JSON.stringify({ event: "run_start", at: new Date().toISOString(), manifestHash: this.manifestHash }) + "\n", { flag: "wx", mode: 0o600 });
  }
  start(id, persist = true, at = new Date().toISOString()) {
    assert.ok(this.schedule.has(id) && !this.started.has(id) && !this.results.has(id), "Invalid/duplicate start");
    this.started.add(id);
    this.startedTimes.set(id, at);
    if (persist) appendFileSync(this.events, JSON.stringify({ event: "start", caseId: id, at }) + "\n");
    return at;
  }
  record(row, persist = true) {
    validateRecord("result", row);
    assert.equal(row.runId, this.manifest.runId);
    assert.ok(this.schedule.has(row.caseId) && !this.results.has(row.caseId), "Unscheduled/duplicate result");
    assert.equal(row.started, this.started.has(row.caseId), "Inconsistent start state");
    if (row.started) assert.ok(row.startedAt && row.endedAt, "Started case needs timestamps");
    assert.ok(!row.attempted || row.started, "Unstarted attempt");
    assert.equal(row.outcome === "not_run", !row.started, "Unstarted slots must be not_run");
    if (row.outcome === "accepted") {
      assert.ok(row.attempted && row.submissions > 0 && row.metrics.metricsComplete, "Invalid accepted evidence");
      const slot = this.schedule.get(row.caseId);
      if (slot.stage === "whole") assert.equal(row.actions, 1, "Protected action did not run exactly once");
    }
    this.results.set(row.caseId, row);
    if (persist) appendFileSync(this.events, JSON.stringify({ event: "result", ...row }) + "\n");
  }
  static recover(directory) {
    assert.ok(!existsSync(join(directory, "summary.json")), "Completed runs cannot be recovered or overwritten");
    const bytes = readFileSync(join(directory, "manifest.json"));
    const manifest = validateRecord("manifest", JSON.parse(bytes));
    const ledger = Object.create(Ledger.prototype);
    Object.assign(ledger, { directory, manifest, manifestHash: sha256(bytes),
      schedule: new Map(manifest.schedule.map(slot => [slot.id, slot])), results: new Map(), started: new Set(),
      startedTimes: new Map(),
      events: join(directory, "events.ndjson") });
    assert.equal(ledger.schedule.size, manifest.schedule.length, "Duplicate schedule");
    const journal = readFileSync(ledger.events);
    const boundary = journal.lastIndexOf(10) + 1;
    assert.ok(boundary > 0, "No complete registration record");
    const records = journal.subarray(0, boundary).toString("utf8").trimEnd().split("\n").map(line => JSON.parse(line));
    assert.equal(records[0].event, "run_start");
    assert.equal(records[0].manifestHash, ledger.manifestHash, "Registered manifest hash changed");
    for (const event of records.slice(1)) {
      if (event.event === "start") ledger.start(event.caseId, false, event.at);
      else if (event.event === "result") {
        const row = { ...event };
        delete row.event;
        ledger.record(row, false);
      } else assert.fail("Unknown journal event");
    }
    if (boundary < journal.length) {
      writeFileSync(join(directory, "interrupted-journal-" + randomUUID() + ".ndjson"), journal, { flag: "wx", mode: 0o600 });
      truncateSync(ledger.events, boundary);
    }
    return ledger.finalize({ cpuSeconds: null, wallSeconds: null });
  }
  finalize({ cpuSeconds, wallSeconds }) {
    assert.equal(sha256(readFileSync(join(this.directory, "manifest.json"))), this.manifestHash, "Manifest changed after registration");
    for (const id of this.schedule.keys()) if (!this.results.has(id)) {
      const row = blankResult(this.manifest.runId, id);
      if (this.started.has(id)) {
        Object.assign(row, { started: true, outcome: "infrastructure_error", reason: "interrupted" });
        row.startedAt = this.startedTimes.get(id); row.endedAt = new Date().toISOString();
        row.metrics.metricsComplete = false;
      }
      this.record(row);
    }
    const rows = [...this.results.values()];
    const counts = Object.fromEntries(outcomes.map(outcome => [outcome, rows.filter(row => row.outcome === outcome).length]));
    const accountingComplete = Number.isFinite(cpuSeconds) && Number.isFinite(wallSeconds);
    const complete = accountingComplete && !counts.not_run && !counts.infrastructure_error && rows.every(row => row.metrics.metricsComplete);
    const summary = { accountingComplete, schemaVersion: 1, runId: this.manifest.runId, mode: this.manifest.mode,
      protocolComplete: this.manifest.mode === "evaluation" && complete && !this.manifest.sourceDirty &&
        this.manifest.schedule.filter(slot => slot.stage === "single").length === 7000 &&
        this.manifest.schedule.filter(slot => slot.stage === "whole").length === (this.manifest.solverFamily === "task-baseline" ? 5600 : 0),
      complete,
      planned: this.schedule.size, started: rows.filter(row => row.started).length, attempted: rows.filter(row => row.attempted).length,
      finalized: rows.filter(row => row.started).length, counts, manifestHash: this.manifestHash,
      eventsHash: sha256(readFileSync(this.events)), stageCpuSeconds: cpuSeconds, stageWallSeconds: wallSeconds };
    validateRecord("summary", summary);
    writeFileSync(join(this.directory, "summary.json"), JSON.stringify(summary, null, 2) + "\n", { flag: "wx", mode: 0o600 });
    chmodSync(this.events, 0o400);
    return summary;
  }
}
