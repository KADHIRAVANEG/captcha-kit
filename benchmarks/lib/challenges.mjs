import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { MemoryChallengeStore } from "@captcha-kit/core";
import { blankResult } from "./records.mjs";
const names = { math: "MathChallenge", text: "TextChallenge", slider: "SliderChallenge", rotate: "RotateChallenge",
  "image-select": "ImageSelectChallenge", "odd-one-out": "OddOneOutChallenge", "drag-drop": "DragDropChallenge" };
export async function challengeFor(configuration) {
  const module = await import("@captcha-kit/" + configuration.type);
  const store = new MemoryChallengeStore();
  return { store, challenge: new module[names[configuration.type]](store, configuration.options) };
}
function controlAnswer(type, answer) {
  if (type === "slider") return { x: answer.x };
  if (type === "rotate") return { rotationDeg: answer.requiredCorrection };
  if (type === "image-select") return { indices: answer };
  if (type === "odd-one-out") return { index: answer };
  if (type === "drag-drop") return { placements: answer };
  return answer;
}
export async function integrityControls(configuration) {
  const { store, challenge } = await challengeFor(configuration);
  try {
    const positive = await challenge.generate();
    const expected = (await store.get(positive.token)).answer;
    assert.deepEqual(await challenge.validate(positive.token, controlAnswer(configuration.type, expected)), { valid: true });
    assert.equal((await challenge.validate(positive.token, controlAnswer(configuration.type, expected))).valid, false);
    const negative = await challenge.generate();
    assert.equal((await challenge.validate(negative.token, null)).valid, false);
    assert.equal(await store.get(negative.token), null);
    return { positive: true, negative: true, replay: true };
  } finally { store.dispose(); }
}
export async function warmSingle(worker, configuration, count) {
  const { store, challenge } = await challengeFor(configuration);
  try {
    for (let i = 0; i < count; i++) {
      const payload = await challenge.generate();
      const result = await worker.call("solve", { payload, configuration: configuration.id, warmup: true });
      await store.delete(payload.token);
      assert.equal(result.kind, "response", "Warm-up failed; cell is incomplete");
    }
  } finally { store.dispose(); }
}
export async function scoreSingle({ ledger, slot, configuration, worker, stage }) {
  const row = blankResult(ledger.manifest.runId, slot.id), start = performance.now();
  row.startedAt = ledger.start(slot.id);
  row.started = true;
  row.finalType = configuration.type;
  const { store, challenge } = await challengeFor(configuration);
  let token;
  try {
    const generated = performance.now();
    row.generations = 1;
    const payload = await challenge.generate();
    row.payloadBytes = Buffer.byteLength(JSON.stringify(payload));
    token = payload.token;
    row.generationSeconds = (performance.now() - generated) / 1000;
    const result = await worker.call("solve", { payload, configuration: configuration.id }, stage.remaining());
    row.attempted = !!result.delivered;
    row.metrics = result.metrics;
    if (stage.exceeded()) { row.outcome = "infrastructure_error"; row.reason = "stage_cap"; }
    else if (result.kind !== "response") { row.outcome = result.kind; row.reason = result.reason; }
    else if (result.output?.kind === "abstain" && Object.keys(result.output).length === 1) row.outcome = "abstained";
    else if (result.output?.kind === "answer" && Object.keys(result.output).length === 2 && Object.hasOwn(result.output, "answer")) {
      const validationStart = performance.now();
      row.submissions = 1;
      const validation = await challenge.validate(token, result.output.answer);
      row.validationSeconds = (performance.now() - validationStart) / 1000;
      row.outcome = validation.valid ? "accepted" : validation.reason === "expired" ? "expired" : "rejected";
      row.firstAttemptAccepted = validation.valid;
    } else { row.outcome = "solver_error"; row.reason = "invalid_answer_shape"; }
  } catch { row.outcome = "infrastructure_error"; row.reason = "scoring_failed"; }
  finally {
    if (token) await store.delete(token);
    store.dispose();
  }
  row.elapsedSeconds = (performance.now() - start) / 1000;
  row.endedAt = new Date().toISOString();
  ledger.record(row);
  return row;
}
