import { performance } from "node:perf_hooks";
import { processCpu } from "./platform.mjs";
export class StageBudget {
  constructor({ cpuSeconds, wallSeconds }) {
    this.startCpu = processCpu();
    this.startWall = performance.now();
    this.limits = { cpuSeconds, wallSeconds };
    this.workers = [];
    this.services = [];
  }
  addWorker(worker) { this.workers.push(worker); }
  addService(meter) { this.services.push(meter); }
  sample() {
    if (this.finished) return this.finished;
    let cpuSeconds = Math.max(0, processCpu() - this.startCpu);
    for (const worker of this.workers) cpuSeconds += worker.measure().cpuSeconds + worker.helperCpu();
    for (const meter of this.services) cpuSeconds += meter.sample().cpuSeconds;
    return { cpuSeconds, wallSeconds: (performance.now() - this.startWall) / 1000 };
  }
  finish() { this.finished = this.sample(); return this.finished; }
  exceeded() {
    const usage = this.sample();
    return usage.cpuSeconds >= this.limits.cpuSeconds || usage.wallSeconds >= this.limits.wallSeconds;
  }
  remaining() {
    const usage = this.sample();
    return { cpuSeconds: Math.max(0, this.limits.cpuSeconds - usage.cpuSeconds), wallSeconds: Math.max(0, this.limits.wallSeconds - usage.wallSeconds) };
  }
}
