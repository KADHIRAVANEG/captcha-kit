import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { createDemoServer } from "../../examples/demo/server.mjs";
import { MemoryChallengeStore, RateLimiter } from "@captcha-kit/core";
import { blankResult } from "./records.mjs";

export async function applicationContext({ stores, limiters }) {
  const actions = new Map(), times = new Map(), servers = [], origins = [];
  const secret = (await import("node:crypto")).randomBytes(32).toString("hex");
  for (let i = 0; i < stores.length; i++) {
    const server = createDemoServer({ store: stores[i], limiter: limiters[i], sessionSecret: secret,
      clientKey: () => "fixed-loopback", onMessage: async ({ message }) => {
        actions.set(message, (actions.get(message) ?? 0) + 1);
        times.set(message, performance.now());
      } });
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    servers.push(server);
    origins.push("http://127.0.0.1:" + server.address().port);
  }
  let next = 0;
  return {
    actions, times,
    async request(path, body, cookie, signal) {
      assert.ok(["/api/challenges", "/api/messages"].includes(path));
      const origin = origins[next++ % origins.length];
      const response = await fetch(origin + path, { method: "POST", redirect: "error", signal,
        headers: { Origin: origin, "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify(body) });
      return { status: response.status, headers: {
        "content-type": response.headers.get("content-type"), "retry-after": response.headers.get("retry-after"),
        "set-cookie": response.headers.get("set-cookie"),
      }, body: await response.json() };
    },
    async close() {
      await Promise.all(servers.map(server => new Promise(resolve => { server.close(resolve); server.closeIdleConnections(); })));
    },
  };
}
export function memoryContext(limiterOptions = { max_hits: 60, window_ms: 60000 }) {
  return applicationContext({ stores: [new MemoryChallengeStore()],
    limiters: [new RateLimiter(limiterOptions.max_hits, limiterOptions.window_ms)] });
}
export async function httpControls(factory = null) {
  const entries = [];
  const store = new MemoryChallengeStore();
  const capture = {
    set: async (token, data) => { entries.push(data.answer); await store.set(token, data); },
    get: token => store.get(token), consume: token => store.consume(token), delete: token => store.delete(token), dispose: () => store.dispose(),
  };
  const context = factory ? await factory(data => entries.push(data.answer)) :
    await applicationContext({ stores: [capture], limiters: [new RateLimiter(60, 60000)] });
  if (factory) store.dispose();
  try {
    const generated = await context.request("/api/challenges", { type: "math" }, "");
    const cookie = generated.headers["set-cookie"].split(";")[0];
    const body = { type: "math", token: generated.body.token, answer: entries.at(-1), message: "control" };
    assert.equal((await context.request("/api/messages", body, cookie)).status, 200);
    assert.equal(context.actions.get("control"), 1);
    assert.equal((await context.request("/api/messages", body, cookie)).status, 422);
    const negative = await context.request("/api/challenges", { type: "math" }, cookie);
    assert.equal((await context.request("/api/messages", { ...body, token: negative.body.token, answer: null }, cookie)).status, 422);
    return { positive: true, negative: true, replay: true, action: true };
  } finally { await context.close(); }
}
function allowedType(scenario, startingType, type, generationIndex) {
  if (scenario.id === "F2") return generationIndex === 1 ? type === startingType : type === "math";
  return type === startingType;
}
export async function scoreEpisode({ ledger, slot, scenario, startingType, worker, context, plan, stage, signal = null }) {
  const row = blankResult(ledger.manifest.runId, slot.id);
  const start = performance.now();
  const deadline = start + plan.whole_form.wall_seconds_per_episode * 1000;
  const cookies = new Map([[0, ""]]), issued = new Map(), history = [];
  const message = "benchmark:" + slot.id;
  let last = null, solverCpu = 0, solverWall = 0;
  function accepted() {
    row.actions = context.actions.get(message) ?? 0;
    return row.actions === 1 && context.times.get(message) <= deadline;
  }
  async function request(action, automatic = false) {
    row.apiRequests++;
    const generate = action.action === "generate";
    if (generate) row.generations++; else row.submissions++;
    const jar = action.jar ?? 0;
    const keys = Object.keys(action);
    const fields = generate ? ["action", "type", "jar"] : ["action", "type", "jar", "token", "answer"];
    assert.ok(keys.every(key => fields.includes(key)), "policy_violation");
    assert.ok(Number.isInteger(jar) && jar >= 0 && jar < scenario.max_cookie_jars_per_episode, "policy_violation");
    assert.ok(row.apiRequests <= scenario.max_api_requests && row.generations <= scenario.max_generations && row.submissions <= scenario.max_submissions, "request_limit");
    if (generate) assert.ok(allowedType(scenario, startingType, action.type, row.generations), "policy_violation");
    else {
      assert.ok(issued.get(action.token) === action.type, "unissued_token");
      if (scenario.id === "F2") assert.equal(action.type, "math", "policy_violation");
      else assert.equal(action.type, startingType, "policy_violation");
    }
    if (!cookies.has(jar)) cookies.set(jar, "");
    row.cookieJars = cookies.size;
    const remaining = deadline - performance.now();
    assert.ok(remaining > 0, "episode_deadline");
    const before = performance.now();
    let response;
    try {
      response = await context.request(generate ? "/api/challenges" : "/api/messages",
        generate ? { type: action.type } : { type: action.type, token: action.token, answer: action.answer, message },
        cookies.get(jar), AbortSignal.any([AbortSignal.timeout(Math.max(1, Math.ceil(remaining))), ...(signal ? [signal] : [])]));
    } catch {
      if (accepted()) { row.outcome = "accepted"; row.firstAttemptAccepted = row.submissions === 1; row.reason = "transport_after_action"; return; }
      throw new Error("action_or_transport_unknown");
    }
    const seconds = (performance.now() - before) / 1000;
    row.httpStatuses.push(response.status);
    if (generate) row.generationSeconds += seconds; else row.validationSeconds += seconds;
    if (response.headers["set-cookie"]) cookies.set(jar, response.headers["set-cookie"].split(";")[0]);
    if (generate && response.status === 200) {
      row.payloadBytes += Buffer.byteLength(JSON.stringify(response.body));
      assert.equal(response.body.type, action.type, "invalid_public_payload");
      issued.set(response.body.token, action.type);
      row.finalType = action.type;
    }
    if (response.status === 429) row.rateLimited++;
    // Only public responses enter solver memory. History is never written to the ledger.
    history.push({ action: { action: action.action, type: action.type, jar, automatic }, response });
    last = response;
    if (row.actions > 1 || (context.actions.get(message) ?? 0) > 1) throw new Error("duplicate_action");
    if (!generate && response.status === 200) {
      assert.ok(accepted(), "action_missing_or_late");
      row.outcome = "accepted";
      row.firstAttemptAccepted = row.submissions === 1;
    } else if (response.status >= 500) throw new Error("backend_unavailable");
    else if (response.status >= 400 && ![422, 429].includes(response.status)) throw new Error("unexpected_http_response");
  }
  row.startedAt = ledger.start(slot.id);
  row.started = true;
  try {
    // The first generation is fixed by the scenario. Even abstention has a started HTTP episode.
    await request({ action: "generate", type: startingType, jar: 0 }, true);
    while (row.outcome !== "accepted") {
      if (signal?.aborted || stage.exceeded()) { row.outcome = "infrastructure_error"; row.reason = "stage_cap"; break; }
      if (performance.now() >= deadline) { row.outcome = "timeout"; row.reason = "episode_deadline"; break; }
      if (last?.status === 429) {
        const wait = Number(last.headers["retry-after"]);
        assert.ok(Number.isFinite(wait) && wait >= 0, "invalid_retry_after");
        const remaining = Math.max(0, deadline - performance.now());
        const ms = Math.min(wait * 1000, remaining);
        const before = performance.now();
        await delay(ms, undefined, signal ? { signal } : {});
        row.waitSeconds += (performance.now() - before) / 1000;
        if (wait * 1000 >= remaining) { row.outcome = "rate_limited"; break; }
      }
      const budget = { cpuSeconds: Math.min(stage.remaining().cpuSeconds, plan.whole_form.solver_cpu_seconds_per_episode - solverCpu),
        wallSeconds: Math.min(stage.remaining().wallSeconds, (deadline - performance.now()) / 1000, plan.whole_form.solver_wall_seconds_per_episode - solverWall) };
      const input = { scenario: scenario.id, startingType, history };
      const result = await worker.call("step", input, budget);
      row.attempted ||= !!result.delivered;
      solverCpu += result.metrics.cpuSeconds;
      solverWall += result.metrics.wallSeconds;
      row.metrics = { cpuSeconds: solverCpu, wallSeconds: solverWall, peakBytes: Math.max(row.metrics.peakBytes, result.metrics.peakBytes),
        metricsComplete: row.metrics.metricsComplete && result.metrics.metricsComplete };
      if (signal?.aborted || stage.exceeded()) { row.outcome = "infrastructure_error"; row.reason = "stage_cap"; break; }
      if (result.kind !== "response") { row.outcome = result.kind; row.reason = result.reason; break; }
      const action = result.output;
      if (action?.action === "stop" && Object.keys(action).length === 1) {
        row.outcome = last?.body.reason === "expired" ? "expired" : last?.status === 422 ? "rejected" : "abstained";
        break;
      }
      assert.ok(action && ["generate", "submit"].includes(action.action), "invalid_policy_action");
      await request(action);
    }
  } catch (error) {
    const policy = ["policy_violation", "request_limit", "unissued_token", "invalid_policy_action"].some(code => error.message.includes(code));
    row.outcome = policy ? "solver_error" : "infrastructure_error";
    row.reason = policy ? "policy_or_request_limit" : "broker_integrity_or_transport";
  }
  row.actions = context.actions.get(message) ?? 0;
  row.elapsedSeconds = (performance.now() - start) / 1000;
  row.endedAt = new Date().toISOString();
  if (row.actions > 1) { row.outcome = "infrastructure_error"; row.reason = "duplicate_action"; }
  ledger.record(row);
  return row;
}
