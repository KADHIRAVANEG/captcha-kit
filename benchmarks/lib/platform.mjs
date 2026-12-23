import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";

export const DEFAULT_IMAGE = "node@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8";
export function docker(args) {
  return execFileSync("docker", args, { encoding: "utf8", timeout: 15000, maxBuffer: 4 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }).trim();
}
export function imageInfo(reference = DEFAULT_IMAGE) {
  assert.match(reference, /^(?:sha256:[a-f0-9]{64}|[^\s]+@sha256:[a-f0-9]{64})$/, "Use an immutable image ID/digest; pull it explicitly before running");
  const image = JSON.parse(docker(["image", "inspect", reference]))[0];
  assert.equal(image.Os, "linux");
  assert.equal(image.Architecture, "amd64");
  return { id: image.Id, reference, platform: "linux/amd64" };
}
export function containerMeter(id) {
  const info = JSON.parse(docker(["inspect", id]))[0];
  const pid = info.State.Pid;
  assert.ok(pid > 0, "Container is not running");
  const line = readFileSync(`/proc/${pid}/cgroup`, "utf8").split("\n").find(value => value.startsWith("0::"));
  assert.ok(line, "Local Linux cgroup v2 access is required; no unmeasured fallback");
  const path = resolve("/sys/fs/cgroup", "." + line.slice(3));
  assert.ok(path.startsWith("/sys/fs/cgroup" + sep), "Invalid cgroup path");
  const sample = () => {
    const stat = Object.fromEntries(readFileSync(path + "/cpu.stat", "utf8").trim().split("\n").map(row => row.split(/\s+/)));
    const cpuSeconds = Number(stat.usage_usec) / 1e6;
    const peakBytes = Number(readFileSync(path + "/memory.peak", "utf8").trim());
    assert.ok(Number.isFinite(cpuSeconds) && Number.isSafeInteger(peakBytes), "Missing resource counters");
    return { cpuSeconds, peakBytes };
  };
  sample();
  return { sample, path };
}
const ticks = Number(execFileSync("getconf", ["CLK_TCK"], { encoding: "utf8" }).trim());
export function processCpu(pid = "self", children = true) {
  const raw = readFileSync(`/proc/${pid}/stat`, "utf8");
  const fields = raw.slice(raw.lastIndexOf(")") + 2).split(" ");
  const count = Number(fields[11]) + Number(fields[12]) + (children ? Number(fields[13]) + Number(fields[14]) : 0);
  assert.ok(Number.isFinite(count) && ticks > 0);
  return count / ticks;
}
