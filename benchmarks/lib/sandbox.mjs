import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { setInterval, clearInterval, setTimeout, clearTimeout } from "node:timers";
import { setTimeout as delay } from "node:timers/promises";
import { docker, containerMeter, processCpu } from "./platform.mjs";

let activeWorker = false;
export class Sandbox {
  constructor({ image, bundle, runtime, limits, startupSeconds = 60, runId = "test" }) {
    this.options = { image, bundle: resolve(bundle), runtime: resolve(runtime), limits, startupSeconds, runId };
    this.buffer = Buffer.alloc(0);
    this.stderrBytes = 0;
    this.last = { cpuSeconds: 0, peakBytes: 0 };
    this.metricsComplete = true;
    this.alive = false;
    this.pending = null;
  }
  inspect() { return JSON.parse(docker(["inspect", this.id]))[0]; }
  measure() {
    if (this.meter && this.alive) {
      try { this.last = this.meter.sample(); }
      catch { this.metricsComplete = false; }
    }
    return { ...this.last, metricsComplete: this.metricsComplete };
  }
  helperCpu() {
    try { return this.child?.pid && this.child.exitCode === null ? processCpu(this.child.pid, false) : 0; } catch { return 0; }
  }
  fail(reason) {
    this.failure ??= reason;
    const pending = this.pending;
    if (pending) { this.pending = null; pending.reject(new Error(reason)); }
  }
  receive(chunk) {
    const cap = this.options.limits.maxOutputBytes + 1024;
    if (this.buffer.length + chunk.length > cap) { this.fail("output_limit"); return; }
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.includes(10)) {
      const index = this.buffer.indexOf(10);
      const line = this.buffer.subarray(0, index).toString("utf8");
      this.buffer = this.buffer.subarray(index + 1);
      let value;
      try { value = JSON.parse(line); } catch { this.fail("invalid_json"); return; }
      const pending = this.pending;
      if (!pending) { this.fail("unsolicited_output"); return; }
      if (!pending.ready && value.kind === "received" && value.id === pending.id && !pending.delivered) {
        pending.delivered = true;
        this.delivered = true;
        continue;
      }
      if (pending.ready ? value.kind !== "ready" || value.version !== 1 || !/^v24\./.test(value.node ?? "") :
        !pending.delivered || value.id !== pending.id || typeof value.ok !== "boolean") {
        this.fail("invalid_envelope"); return;
      }
      if (!pending.ready && value.ok && Buffer.byteLength(JSON.stringify(value.output) ?? "") > this.options.limits.maxOutputBytes) {
        this.fail("output_limit"); return;
      }
      this.pending = null;
      pending.resolve(value);
    }
  }

  async start() {
    assert.equal(activeWorker, false, "Only one sandbox may run at once");
    activeWorker = true;
    this.claimed = true;
    const { image, bundle, runtime, limits } = this.options;
    const start = performance.now();
    try {
      this.id = docker(["create", "--interactive", "--init", "--name", "captcha-bench-" + randomUUID(),
        "--label", "org.captcha-kit.benchmark.worker=true", "--label", "org.captcha-kit.benchmark.run=" + this.options.runId,
        "--network=none", "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges",
        "--user=65532:65532", "--cpus=1", "--memory=" + limits.memoryMiB + "m", "--memory-swap=" + limits.memoryMiB + "m",
        "--pids-limit=64", "--cgroupns=private", "--ulimit", "core=0:0", "--ulimit", "nofile=128:128",
        "--tmpfs", "/tmp:rw,noexec,nosuid,nodev,size=64m,mode=1777", "--log-driver=none",
        "--mount", "type=bind,src=" + bundle + ",dst=/solver,readonly",
        "--mount", "type=bind,src=" + runtime + ",dst=/runtime,readonly",
        "--env", "HOME=/tmp", "--env", "NODE_OPTIONS=", "--env", "LANG=C.UTF-8",
        "--entrypoint", "/usr/local/bin/node", image, "/runtime/worker.mjs"]);
      const info = this.inspect(), h = info.HostConfig;
      assert.equal(info.Config.User, "65532:65532");
      assert.equal(h.NetworkMode, "none");
      assert.equal(h.ReadonlyRootfs, true);
      assert.equal(h.Privileged, false);
      assert.equal(h.Memory, limits.memoryMiB * 1024 * 1024);
      assert.equal(h.MemorySwap, h.Memory);
      assert.equal(h.NanoCpus, 1e9);
      assert.equal(h.PidsLimit, 64);
      assert.ok(h.CapDrop.includes("ALL") && h.SecurityOpt.includes("no-new-privileges"));
      assert.equal(info.Mounts.length, 2);
      assert.ok(info.Mounts.every(mount => ["/solver", "/runtime"].includes(mount.Destination) && mount.Type === "bind" && !mount.RW));
      const allowed = new Set(["PATH", "NODE_VERSION", "YARN_VERSION", "HOME", "NODE_OPTIONS", "LANG"]);
      assert.ok(info.Config.Env.every(value => allowed.has(value.split("=", 1)[0])), "Image/client injected unexpected environment variables");
      this.policy = { network: h.NetworkMode, readonly: h.ReadonlyRootfs, user: info.Config.User,
        memoryBytes: h.Memory, cpuCores: 1, pids: h.PidsLimit, mounts: info.Mounts.map(m => m.Destination), noNewPrivileges: true };
      const ready = new Promise((resolveReady, reject) => { this.pending = { ready: true, resolve: resolveReady, reject }; });
      // Install a rejection handler before asynchronous PID/cgroup discovery.
      ready.catch(() => {});
      this.child = spawn("docker", ["start", "--attach", "--interactive", this.id], { stdio: ["pipe", "pipe", "pipe"] });
      this.child.stdout.on("data", chunk => this.receive(chunk));
      this.child.stderr.on("data", chunk => {
        this.stderrBytes += chunk.length;
        if (this.stderrBytes > limits.maxOutputBytes) this.fail("stderr_limit");
      });
      this.child.stdin.on("error", () => this.fail("worker_pipe"));
      this.child.on("error", () => this.fail("docker_start"));
      this.child.on("close", () => { this.alive = false; this.fail("worker_exit"); });
      const timeout = performance.now() + this.options.startupSeconds * 1000;
      while (!this.meter) {
        if (this.failure) throw new Error(this.failure);
        if (performance.now() >= timeout) throw new Error("startup_timeout");
        const state = this.inspect().State;
        if (state.Running) { this.alive = true; this.meter = containerMeter(this.id); }
        else await delay(20);
      }
      const poll = setInterval(() => {
        this.measure();
        if (performance.now() >= timeout) this.fail("startup_timeout");
      }, 25);
      try { this.workerNode = (await ready).node; } finally { clearInterval(poll); }
      assert.ok(this.metricsComplete, "Resource counters unavailable");
      this.startup = { node: this.workerNode, wallSeconds: (performance.now() - start) / 1000, ...this.measure() };
      return this;
    } catch (error) { await this.close(); throw error; }
  }
  async call(method, input, budget = {}) {
    assert.ok(["solve", "step"].includes(method));
    const { limits } = this.options;
    const bytes = JSON.stringify({ id: randomUUID(), method, input });
    assert.ok(Buffer.byteLength(JSON.stringify(input)) <= limits.maxInputBytes, "public_input_limit");
    if (this.failure || !this.alive) return { kind: "infrastructure_error", reason: "worker_unavailable", metrics: this.measure() };
    assert.equal(this.pending, null, "Only one request may be pending");
    this.delivered = false;
    const id = JSON.parse(bytes).id;
    const before = this.measure(), start = performance.now();
    const wallLimit = Math.min(limits.wallSeconds, budget.wallSeconds ?? Infinity);
    const cpuLimit = Math.min(limits.cpuSeconds, budget.cpuSeconds ?? Infinity);
    const metrics = () => {
      const now = this.measure();
      return { cpuSeconds: Math.max(0, now.cpuSeconds - before.cpuSeconds), wallSeconds: (performance.now() - start) / 1000,
        peakBytes: now.peakBytes, metricsComplete: now.metricsComplete };
    };
    const over = value => value.wallSeconds >= wallLimit ? "wall_limit" : value.cpuSeconds >= cpuLimit ? "cpu_limit" : null;
    let poll;
    try {
      const response = new Promise((resolveResponse, reject) => { this.pending = { id, resolve: resolveResponse, reject }; });
      poll = setInterval(() => {
        const value = metrics();
        const reason = over(value);
        if (!value.metricsComplete) this.fail("resource_counters_lost");
        else if (reason) this.fail(reason);
      }, 25);
      this.child.stdin.write(bytes + "\n");
      const result = await response;
      const measured = metrics();
      const reason = over(measured);
      if (reason || !measured.metricsComplete) throw new Error(reason ?? "resource_counters_lost");
      if (!result.ok) return { kind: "solver_error", reason: "solver_exception", delivered: this.delivered, metrics: measured };
      return { kind: "response", output: result.output, delivered: this.delivered, metrics: measured };
    } catch (error) {
      const measured = metrics();
      let oom = false;
      try { oom = this.inspect().State.OOMKilled; } catch { /* Docker failure leaves metrics incomplete. */ }
      const reason = oom ? "memory_limit" : error.message;
      const kind = ["cpu_limit", "wall_limit"].includes(reason) ? "timeout" :
        ["resource_counters_lost", "run_interrupted"].includes(reason) && !oom ? "infrastructure_error" : "solver_error";
      await this.close();
      return { kind, reason, delivered: this.delivered, metrics: measured };
    } finally { if (poll) clearInterval(poll); }
  }
  async close() {
    this.measure();
    if (this.id) {
      try { docker(["rm", "--force", this.id]); } catch { /* Report worker failure; never run a host fallback. */ }
      this.id = null;
    }
    this.alive = false;
    if (this.child && this.child.exitCode === null) {
      await new Promise(resolveClose => {
        const timer = setTimeout(() => { this.child.kill("SIGTERM"); resolveClose(); }, 1000);
        this.child.once("close", () => { clearTimeout(timer); resolveClose(); });
      });
    }
    if (this.claimed) { activeWorker = false; this.claimed = false; }
  }
}
