import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { sandbox, scratch } from "./helpers.mjs";

test("real Docker worker cannot read the host oracle/repository, env, socket, or network; code/root are read-only", async t => {
  const directory = scratch(), privatePath = join(directory, "private-answer.json");
  const canary = "private-fixture-never-mounted";
  writeFileSync(privatePath, canary);
  const previous = process.env.CAPTCHA_PRIVATE_CANARY;
  process.env.CAPTCHA_PRIVATE_CANARY = canary;
  t.after(() => { if (previous === undefined) delete process.env.CAPTCHA_PRIVATE_CANARY; else process.env.CAPTCHA_PRIVATE_CANARY = previous; });
  let requests = 0;
  const server = createServer((req, res) => { requests++; res.end(canary); });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const worker = await sandbox(t);
  const result = await worker.call("solve", { mode: "isolation", privatePath,
    repositoryPath: resolve("packages/core/src/challenge.ts"), hostPort: server.address().port });
  assert.equal(result.kind, "response");
  assert.deepEqual(result.output, { privateFileDenied: true, repositoryDenied: true, socketDenied: true, secretAbsent: true,
    rootReadonly: true, bundleReadonly: true, networkDenied: true, uid: 65532, temporaryWritable: true });
  assert.equal(requests, 0);
  assert.equal(worker.policy.memoryBytes, 512 * 1024 * 1024);
  assert.equal(worker.policy.network, "none");
  assert.equal(result.metrics.metricsComplete, true);
  assert.ok(result.metrics.peakBytes > 0);
});

test("CPU quota includes child processes, not just the solver's self-report", async t => {
  const worker = await sandbox(t, { cpuSeconds: 0.2, wallSeconds: 3 });
  const result = await worker.call("solve", { mode: "child-cpu" });
  assert.equal(result.kind, "timeout");
  assert.equal(result.reason, "cpu_limit");
  assert.ok(result.metrics.cpuSeconds >= 0.2);
  assert.equal(worker.alive, false);
});

test("wall timeout stops an idle worker", async t => {
  const worker = await sandbox(t, { wallSeconds: 0.15 });
  const result = await worker.call("solve", { mode: "wait" });
  assert.equal(result.kind, "timeout");
  assert.equal(result.reason, "wall_limit");
});

test("answer and streaming output limits terminate workers without unbounded buffers", async t => {
  const worker = await sandbox(t);
  const result = await worker.call("solve", { mode: "output" });
  assert.equal(result.kind, "solver_error");
  assert.equal(result.reason, "output_limit");
  await worker.close();
  const flood = await sandbox(t);
  const second = await flood.call("solve", { mode: "flood" });
  assert.equal(second.kind, "solver_error");
  assert.equal(second.reason, "output_limit");
});

test("cgroup memory hard limit stops an allocating worker", async t => {
  const worker = await sandbox(t, { memoryMiB: 128 });
  const result = await worker.call("solve", { mode: "memory" });
  assert.equal(result.kind, "solver_error");
  assert.equal(result.reason, "memory_limit");
  assert.equal(worker.alive, false);
});

test("missing resource counters fail closed instead of trusting worker metrics", async t => {
  const worker = await sandbox(t);
  worker.meter.sample = () => { throw new Error("unavailable"); };
  const result = await worker.call("solve", { mode: "constant", value: 4 });
  assert.equal(result.kind, "infrastructure_error");
  assert.equal(result.metrics.metricsComplete, false);
});
