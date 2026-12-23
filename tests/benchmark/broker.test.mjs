import { test } from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { readFileSync } from "node:fs";
import { scoreEpisode, memoryContext, httpControls } from "../../benchmarks/lib/broker.mjs";
import { StageBudget } from "../../benchmarks/lib/budget.mjs";
import { ledgerFor, plan, stage } from "./helpers.mjs";

// Synthetic transport model, not a CAPTCHA solver or a production server.
function syntheticContext({ missingAction = false, duplicate = false, transportLoss = false, rateLimit = false } = {}) {
  const actions = new Map(), times = new Map(), tokens = [];
  const calls = [];
  return { actions, times, tokens, calls,
    async request(path, body, cookie) {
      calls.push({ path, type: body.type, cookie });
      if (rateLimit) return { status: 429, headers: { "retry-after": "1" }, body: {} };
      if (path === "/api/challenges") {
        const token = "synthetic-" + tokens.length;
        tokens.push(token);
        return { status: 200, headers: { "set-cookie": "fixture-session=" + tokens.length + "; HttpOnly" }, body: { token, type: body.type, clientData: { fixture: true } } };
      }
      if (body.answer !== 4) return { status: 422, headers: {}, body: { reason: "incorrect_answer" } };
      if (!missingAction) { actions.set(body.message, duplicate ? 2 : 1); times.set(body.message, performance.now()); }
      if (transportLoss) throw new Error("simulated loss after action");
      return { status: 200, headers: {}, body: { valid: true } };
    },
  };
}
function fixtureWorker(policy) {
  return { call: async (method, input) => ({ kind: "response", delivered: true, output: policy(input),
    metrics: { cpuSeconds: 0.001, wallSeconds: 0.001, peakBytes: 1024, metricsComplete: true } }) };
}
async function episode(context, policy, id = "F0", type = "math", overrides = {}) {
  const ledger = ledgerFor(1, "whole"), slot = ledger.manifest.schedule[0];
  const result = await scoreEpisode({ ledger, slot, context, worker: fixtureWorker(policy), scenario: plan.whole_form.scenarios.find(s => s.id === id),
    startingType: type, plan: { ...plan, whole_form: { ...plan.whole_form, ...overrides } }, stage });
  return { result, ledger };
}
function submit(view, answer = 4, jar = 0) {
  const generated = view.history.filter(item => item.action.action === "generate").at(-1).response.body;
  return { action: "submit", type: generated.type, token: generated.token, answer, jar };
}

test("HTTP success requires the private action counter, not a public valid flag", async () => {
  const good = await episode(syntheticContext(), view => submit(view));
  assert.equal(good.result.outcome, "accepted");
  assert.equal(good.result.actions, 1);
  assert.equal(good.result.firstAttemptAccepted, true);
  const missing = await episode(syntheticContext({ missingAction: true }), view => submit(view));
  assert.equal(missing.result.outcome, "infrastructure_error");
  const duplicated = await episode(syntheticContext({ duplicate: true }), view => submit(view));
  assert.equal(duplicated.result.outcome, "infrastructure_error");
  assert.equal(duplicated.result.actions, 2);
});

test("alternative flow charges both generations and records the final math route", async () => {
  const context = syntheticContext();
  const { result, ledger } = await episode(context, view => view.history.length === 1 ?
    { action: "generate", type: "math", jar: 0 } : submit(view), "F2", "text");
  assert.equal(result.outcome, "accepted");
  assert.equal(result.finalType, "math");
  assert.deepEqual([result.generations, result.submissions, result.apiRequests], [2, 1, 3]);
  const log = readFileSync(ledger.events, "utf8");
  for (const token of context.tokens) assert.ok(!log.includes(token));
  assert.ok(!log.includes("fixture-session"));
});

test("three fresh jars do not reset the centralized episode request budget", async () => {
  const context = syntheticContext();
  const { result } = await episode(context, view => {
    const generations = view.history.filter(item => item.action.action === "generate").length;
    if (view.history.at(-1).action.action === "submit") return { action: "generate", type: "math", jar: generations };
    return submit(view, generations === 3 ? 4 : 0, generations - 1);
  }, "F4");
  assert.equal(result.outcome, "accepted");
  assert.deepEqual([result.generations, result.submissions, result.apiRequests], [3, 3, 6]);
  assert.equal(result.firstAttemptAccepted, false);
  assert.equal(context.calls.filter(call => call.path === "/api/challenges").every(call => call.cookie === ""), true);
});

test("broker refuses forbidden URLs, extra requests, and unissued opaque tokens", async () => {
  for (const policy of [
    () => ({ action: "generate", type: "math", jar: 0 }),
    view => ({ ...submit(view), url: "http://example.invalid" }),
    () => ({ action: "submit", type: "math", token: "unissued", answer: 4 }),
  ]) {
    const context = syntheticContext();
    const { result } = await episode(context, policy);
    assert.equal(result.outcome, "solver_error");
    assert.equal(context.calls.length, 1);
    assert.equal(result.actions, 0);
  }
});

test("throttle deadline is rate_limited rather than a fake solve timeout", async () => {
  const { result } = await episode(syntheticContext({ rateLimit: true }), () => assert.fail("solver should not run during wait"), "F0", "math", { wall_seconds_per_episode: 0.03 });
  assert.equal(result.outcome, "rate_limited");
  assert.equal(result.rateLimited, 1);
  assert.ok(result.waitSeconds > 0);
  assert.equal(result.attempted, false);
});

test("real application controls run privately; a campaign retains its limiter state", async t => {
  assert.deepEqual(await httpControls(), { positive: true, negative: true, replay: true, action: true });
  const context = await memoryContext({ max_hits: 1, window_ms: 1000 });
  t.after(() => context.close());
  const first = await episode(context, () => ({ action: "stop" }));
  assert.equal(first.result.outcome, "abstained");
  const second = await episode(context, () => ({ action: "stop" }), "F0", "math", { wall_seconds_per_episode: 0.03 });
  assert.equal(second.result.outcome, "rate_limited");
});

test("an on-time action survives a lost response without hiding the diagnostic", async () => {
  const { result } = await episode(syntheticContext({ transportLoss: true }), view => submit(view));
  assert.equal(result.outcome, "accepted");
  assert.equal(result.reason, "transport_after_action");
});

test("stage budgets charge worker and service CPU and preserve completed stage totals", () => {
  const budget = new StageBudget({ cpuSeconds: 2, wallSeconds: 10 });
  budget.addWorker({ measure: () => ({ cpuSeconds: 1 }), helperCpu: () => 0.1 });
  budget.addService({ sample: () => ({ cpuSeconds: 1 }) });
  assert.equal(budget.exceeded(), true);
  const final = budget.finish();
  assert.deepEqual(budget.sample(), final);
});
