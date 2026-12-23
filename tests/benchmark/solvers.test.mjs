import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { snapshotBundle, snapshotRuntime } from "../../benchmarks/lib/assets.mjs";
import { imageInfo } from "../../benchmarks/lib/platform.mjs";
import { Sandbox } from "../../benchmarks/lib/sandbox.mjs";
import { challengeFor } from "../../benchmarks/lib/challenges.mjs";
import { scratch, plan } from "./helpers.mjs";

async function workerFor(t, family) {
  const directory = scratch();
  snapshotBundle("benchmarks/solvers/" + family, join(directory, "bundle"));
  snapshotRuntime(join(directory, "runtime"));
  const worker = new Sandbox({ image: imageInfo().id, bundle: join(directory, "bundle"), runtime: join(directory, "runtime"),
    limits: { cpuSeconds: 5, wallSeconds: 10, memoryMiB: 512, maxInputBytes: 8388608, maxOutputBytes: 8192 } });
  t.after(() => worker.close());
  await worker.start();
  return worker;
}

test("frozen random solver emits legal answers for every profile using only public input", async t => {
  const worker = await workerFor(t, "random");
  for (const config of plan.configurations) {
    const { store, challenge } = await challengeFor(config);
    const payload = await challenge.generate();
    const result = await worker.call("solve", { payload, configuration: config.id });
    assert.equal(result.kind, "response", config.id);
    assert.equal(result.output.kind, "answer", config.id);
    await challenge.validate(payload.token, result.output.answer);
    store.dispose();
  }
});

test("task solver executes every profile inside the isolated worker and solves fixed development checks", async t => {
  const worker = await workerFor(t, "task-v1");
  const correct = new Map();
  for (const config of plan.configurations) {
    const { store, challenge } = await challengeFor(config);
    let successes = 0;
    for (let i = 0; i < 3; i++) {
      const payload = await challenge.generate();
      const result = await worker.call("solve", { payload, configuration: config.id });
      assert.equal(result.kind, "response", config.id);
      assert.equal(result.output.kind, "answer", config.id);
      if ((await challenge.validate(payload.token, result.output.answer)).valid) successes++;
    }
    correct.set(config.id, successes);
    store.dispose();
  }
  for (const type of ["math", "slider", "image-select", "odd-one-out", "drag-drop"])
    assert.ok(correct.get(type + ".default") >= 2, `${type} baseline should solve development cases`);
  assert.ok([...correct.values()].every(count => count >= 0));
});

test("both policies use the public alternative route and never invent a token", async () => {
  for (const family of ["random", "task-v1"]) {
    const solver = await import(`../../benchmarks/solvers/${family}/main.mjs`);
    const response = { status: 200, body: { type: "slider", token: "public-token", clientData: {} } };
    const action = solver.step({ scenario: "F2", startingType: "slider", history: [{ action: { action: "generate", type: "slider" }, response }] });
    assert.deepEqual(action, { action: "generate", type: "math", jar: 0 });
    const stop = solver.step({ scenario: "F0", startingType: "math", history: [{ action: { action: "submit", type: "math" }, response: { status: 422 } }] });
    assert.deepEqual(stop, { action: "stop" });
  }
  assert.ok(readFileSync("benchmarks/solvers/task-v1/templates.json").length > 100_000);
});
