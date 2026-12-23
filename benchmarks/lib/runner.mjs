import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { cpus, totalmem, release } from "node:os";
import { resolve, join } from "node:path";
import { sha256, snapshotBundle, snapshotRuntime, sourceInventory } from "./assets.mjs";
import { DEFAULT_IMAGE, imageInfo } from "./platform.mjs";
import { Sandbox } from "./sandbox.mjs";
import { Ledger } from "./records.mjs";
import { StageBudget } from "./budget.mjs";
import { challengeFor, integrityControls, warmSingle, scoreSingle } from "./challenges.mjs";
import { httpControls, memoryContext, scoreEpisode } from "./broker.mjs";
import { RedisService, REDIS_IMAGE } from "./redis-service.mjs";
import { writeEvaluationReport } from "./report.mjs";

export function scheduleSmoke(plan, { stage = "all", cases = 1, configurationIds = null, scenarios = null, backends = null, seed = "m1-02-smoke-v1" } = {}) {
  assert.ok(Number.isSafeInteger(cases) && cases >= 1 && cases <= 10, "Smoke accepts 1–10 slots per group");
  assert.ok(["all", "single", "whole"].includes(stage));
  const slots = [];
  for (const config of plan.configurations) if (stage !== "whole" && (!configurationIds || configurationIds.includes(config.id))) {
    for (let index = 0; index < cases; index++) slots.push({ id: randomUUID(), group: "single:" + config.id,
      stage: "single", configuration: config.id, scenario: null, backend: null, index });
  }
  for (const backend of plan.whole_form.backends) for (const scenario of plan.whole_form.scenarios) for (const type of scenario.starting_types) {
    if (stage === "single" || (backends && !backends.includes(backend)) || (scenarios && !scenarios.includes(scenario.id))) continue;
    if (configurationIds && !configurationIds.includes(type + ".default")) continue;
    for (let index = 0; index < cases; index++) slots.push({ id: randomUUID(), group: ["whole", backend, scenario.id, type].join(":"),
      stage: "whole", configuration: type + ".default", scenario: scenario.id, backend, index });
  }
  assert.ok(slots.length > 0, "No smoke slots selected");
  // Shuffle groups, preserving ordered episodes/limiter state inside each campaign.
  const groups = [...new Set(slots.map(slot => slot.group))].sort((a, b) => sha256(seed + a).localeCompare(sha256(seed + b)));
  return ["single", "whole"].flatMap(stageName => groups.filter(group => group.startsWith(stageName + ":")).flatMap(group => slots.filter(slot => slot.group === group)));
}
export function scheduleEvaluation(plan, seed, family = "task-baseline") {
  assert.ok(typeof seed === "string" && seed.length >= 8, "Evaluation requires a recorded schedule seed");
  const slots = [];
  for (const config of plan.configurations) for (let index = 0; index < plan.single_challenge.cases_per_configuration_per_family; index++)
    slots.push({ id: randomUUID(), group: "single:" + config.id, stage: "single", configuration: config.id,
      scenario: null, backend: null, index });
  for (const backend of family === "task-baseline" ? plan.whole_form.backends : []) for (const scenario of plan.whole_form.scenarios)
    for (const type of scenario.starting_types) for (let index = 0; index < scenario.episodes_per_starting_type; index++)
      slots.push({ id: randomUUID(), group: ["whole", backend, scenario.id, type].join(":"), stage: "whole",
        configuration: type + ".default", scenario: scenario.id, backend, index });
  assert.equal(slots.filter(slot => slot.stage === "single").length, 7000, "Protocol single schedule changed");
  assert.equal(slots.filter(slot => slot.stage === "whole").length, family === "task-baseline" ? 5600 : 0, "Protocol whole schedule changed");
  const groups = [...new Set(slots.map(slot => slot.group))].sort((a, b) => sha256(seed + a).localeCompare(sha256(seed + b)));
  return ["single", "whole"].flatMap(stage => groups.filter(group => group.startsWith(stage + ":"))
    .flatMap(group => slots.filter(slot => slot.group === group)));
}
function git(args) { return execFileSync("git", args, { encoding: "utf8" }).trim(); }
export async function runSmoke({ directory, bundle = "benchmarks/fixtures/abstain", image = DEFAULT_IMAGE, selection = {}, signal = null, mode = "smoke" }) {
  const planBytes = readFileSync(new URL("../../docs/evaluation/plan.v1.json", import.meta.url));
  const plan = JSON.parse(planBytes);
  assert.ok(["smoke", "evaluation"].includes(mode));
  if (mode === "evaluation") {
    assert.ok(["benchmarks/solvers/random", "benchmarks/solvers/task-v1"].includes(bundle), "Only frozen solver bundles may be evaluated");
    assert.equal(git(["status", "--porcelain", "--untracked-files=all"]), "", "Evaluation requires a clean source tree");
    assert.match(process.version, /^v24\./, "Evaluation host must use Node 24");
    assert.equal(process.platform + "/" + process.arch, "linux/x64", "Evaluation requires Linux x86_64");
  }
  const directoryPath = resolve(directory);
  mkdirSync(directoryPath, { recursive: false, mode: 0o700 });
  const snapshot = snapshotBundle(bundle, join(directoryPath, "bundle"));
  const runtimeHash = snapshotRuntime(join(directoryPath, "runtime"));
  const resolvedImage = imageInfo(image);
  const limits = { cpuSeconds: plan.solver_budget.cpu_seconds_per_attempt, wallSeconds: plan.solver_budget.wall_seconds_per_attempt,
    memoryMiB: plan.environment.solver_memory_mib, maxInputBytes: plan.solver_budget.max_public_input_bytes,
    maxOutputBytes: plan.solver_budget.max_answer_output_bytes };
  const inventory = sourceInventory("benchmarks");
  const family = resolve(bundle) === resolve("benchmarks/solvers/random") ? "random" :
    resolve(bundle) === resolve("benchmarks/solvers/task-v1") ? "task-baseline" : "smoke-fixture";
  const seed = selection.seed ?? (mode === "evaluation" ? randomUUID() : "m1-02-smoke-v1");
  const manifest = { harnessHash: inventory.sha256, solverFamily: family, solverVersion: snapshot.sha256, redisImage: REDIS_IMAGE, schemaVersion: 1, runId: randomUUID(), mode, createdAt: new Date().toISOString(),
    sourceCommit: git(["rev-parse", "HEAD"]), sourceDirty: !!git(["status", "--porcelain"]),
    sourceDiffHash: sha256(git(["diff", "HEAD"])), lockHash: sha256(readFileSync("package-lock.json")),
    protocolId: plan.protocol_id, protocolVersion: plan.version, protocolHash: sha256(planBytes), image: resolvedImage.id,
    runtimeHash, bundleHash: snapshot.sha256, hostNode: process.version, hostPlatform: process.platform + "/" + process.arch + "/" + release(),
    cpuModel: cpus()[0].model, memoryBytes: totalmem(), seed,
    isolation: "local-linux-cgroup-v2-docker-no-network", schedule: mode === "evaluation" ? scheduleEvaluation(plan, seed, family) : scheduleSmoke(plan, selection), limits,
    stageCaps: { singleCpuSeconds: plan.single_challenge.max_stage_cpu_hours * 3600, singleWallSeconds: plan.single_challenge.max_stage_wall_hours * 3600,
      wholeCpuSeconds: plan.whole_form.max_stage_cpu_hours * 3600, wholeWallSeconds: plan.whole_form.max_stage_wall_hours * 3600 } };
  const ledger = new Ledger(directoryPath, manifest);
  writeFileSync(join(directoryPath, "harness-sources.json"), JSON.stringify(inventory, null, 2) + "\n", { flag: "wx", mode: 0o444 });
  writeFileSync(join(directoryPath, "bundle-manifest.json"), JSON.stringify(snapshot, null, 2) + "\n", { flag: "wx", mode: 0o444 });
  const stages = {};
  let currentStage = null;
  const controls = [];
  let redis = null, aborted = false;
  try {
    const groups = [...new Set(manifest.schedule.map(slot => slot.group))];
    for (const group of groups) {
      const slots = manifest.schedule.filter(slot => slot.group === group), first = slots[0];
      if (currentStage !== first.stage) {
        if (currentStage) stages[currentStage].finish();
        currentStage = first.stage;
        stages[currentStage] = new StageBudget({ cpuSeconds: manifest.stageCaps[currentStage + "CpuSeconds"], wallSeconds: manifest.stageCaps[currentStage + "WallSeconds"] });
      }
      const stage = stages[first.stage];
      if (signal?.aborted || stage.exceeded()) { aborted = true; break; }
      const configuration = plan.configurations.find(config => config.id === first.configuration);
      let worker, context, interrupt;
      try {
        if (first.backend === "redis-two-instance" && !redis) { redis = await new RedisService().start(); stage.addService(redis); }
        const sanity = first.stage === "single" ? await integrityControls(configuration) :
          await httpControls(first.backend === "redis-two-instance" ? trace => redis.campaign(plan.whole_form.limiter, trace) : null);
        controls.push({ group, ...sanity });
        worker = new Sandbox({ image: resolvedImage.id, bundle: join(directoryPath, "bundle"), runtime: join(directoryPath, "runtime"), limits,
          startupSeconds: plan.solver_budget.startup_wall_seconds_per_worker, runId: manifest.runId });
        stage.addWorker(worker);
        interrupt = () => { worker.fail("run_interrupted"); void worker.close(); };
        signal?.addEventListener("abort", interrupt, { once: true });
        if (signal?.aborted) throw new Error("run_interrupted");
        await worker.start();
        controls.push({ group, startup: worker.startup, isolation: worker.policy });
        const warmupStart = worker.measure(), warmupWall = performance.now();
        if (first.stage === "single") await warmSingle(worker, configuration, plan.solver_budget.warmup_cases_per_configuration);
        else {
          // Prime only model/transport code using unscored private-namespace payloads;
          // do not make campaign requests or let policy output execute during warmup.
          const { store, challenge } = await challengeFor(configuration);
          try {
            for (let i = 0; i < plan.solver_budget.warmup_cases_per_configuration; i++) {
              const payload = await challenge.generate();
              const result = await worker.call("step", { scenario: first.scenario, startingType: configuration.type,
                history: [{ action: { action: "generate", type: configuration.type, jar: 0 }, response: { status: 200, headers: {}, body: payload } }], warmup: true });
              await store.delete(payload.token);
              assert.equal(result.kind, "response", "Policy warm-up failed");
            }
          } finally { store.dispose(); }
          if (first.backend === "memory-single-instance") context = await memoryContext(plan.whole_form.limiter);
          else {
            context = await redis.campaign(plan.whole_form.limiter);
          }
        }
        const warmupEnd = worker.measure();
        controls.push({ group, warmup: { cases: plan.solver_budget.warmup_cases_per_configuration,
          cpuSeconds: warmupEnd.cpuSeconds - warmupStart.cpuSeconds, wallSeconds: (performance.now() - warmupWall) / 1000 } });
        for (const slot of slots) {
          if (signal?.aborted || stage.exceeded()) { aborted = true; break; }
          const row = first.stage === "single" ? await scoreSingle({ ledger, slot, configuration, worker, stage }) :
            await scoreEpisode({ ledger, slot, scenario: plan.whole_form.scenarios.find(s => s.id === first.scenario),
              startingType: configuration.type, worker, context, plan, stage, signal });
          if (row.outcome === "infrastructure_error" || !row.metrics.metricsComplete || !worker.alive) { aborted = true; break; }
        }
      } catch {
        // No oracle, payload, cookie, or untrusted exception text is persisted.
        controls.push({ group, setupFailed: true });
        aborted = true;
      } finally {
        if (interrupt) signal?.removeEventListener("abort", interrupt);
        if (context) await context.close();
        if (worker) await worker.close();
      }
      if (aborted) break;
    }
  } finally {
    if (redis) await redis.close();
    writeFileSync(join(directoryPath, "controls.json"), JSON.stringify(controls, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  }
  if (currentStage) stages[currentStage].finish();
  const single = stages.single?.sample() ?? { cpuSeconds: 0, wallSeconds: 0 };
  const whole = stages.whole?.sample() ?? { cpuSeconds: 0, wallSeconds: 0 };
  const summary = ledger.finalize({ cpuSeconds: single.cpuSeconds + whole.cpuSeconds, wallSeconds: single.wallSeconds + whole.wallSeconds });
  // Documents are generated from sanitized records only. No rates/efficacy claims
  // are computed from the abstaining transport fixture.
  if (mode === "evaluation") writeEvaluationReport(directoryPath, manifest, summary);
  else writeFileSync(join(directoryPath, "report.md"), "# Harness " + mode + " report\n\n" +
    "Mode: " + mode + ". Protocol evaluation complete: " + summary.protocolComplete + ".\n\n" +
    "Scheduled slots: " + summary.planned + "; finalized starts: " + summary.finalized + ".\n\n" +
    "Outcomes: " + JSON.stringify(summary.counts) + ".\n\n" +
    "Transport/ledger complete: " + summary.complete + ".\n", { flag: "wx", mode: 0o600 });
  chmodSync(join(directoryPath, "controls.json"), 0o400);
  return summary;
}
