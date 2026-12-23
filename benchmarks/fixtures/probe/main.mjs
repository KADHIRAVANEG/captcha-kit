import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { connect } from "node:net";
const deniedRead = path => { try { readFileSync(path); return false; } catch { return true; } };
export async function solve(input) {
  if (input.mode === "isolation") {
    let rootReadonly = false, bundleReadonly = false;
    try { writeFileSync("/unexpected", "x"); } catch { rootReadonly = true; }
    try { writeFileSync("/solver/extra", "x"); } catch { bundleReadonly = true; }
    writeFileSync("/tmp/disposable", "ok");
    const networkDenied = await new Promise(resolve => {
      const socket = connect({ host: "127.0.0.1", port: input.hostPort });
      socket.setTimeout(300);
      socket.on("connect", () => { socket.destroy(); resolve(false); });
      socket.on("error", () => resolve(true));
      socket.on("timeout", () => { socket.destroy(); resolve(true); });
    });
    return { privateFileDenied: deniedRead(input.privatePath), repositoryDenied: deniedRead(input.repositoryPath),
      socketDenied: !existsSync("/var/run/docker.sock"), secretAbsent: !process.env.CAPTCHA_PRIVATE_CANARY,
      rootReadonly, bundleReadonly, networkDenied, uid: process.getuid(), temporaryWritable: true };
  }
  if (input.mode === "cpu") { while (true) { /* intentional quota probe */ } }
  if (input.mode === "child-cpu") {
    spawn(process.execPath, ["-e", "while(true){}"], { stdio: "ignore" });
    return new Promise(() => {});
  }
  if (input.mode === "wait") return new Promise(() => {});
  if (input.mode === "output") return "x".repeat(20000);
  if (input.mode === "flood") { while (true) process.stdout.write("x".repeat(10000)); }
  if (input.mode === "memory") {
    const retained = [];
    while (true) { retained.push(Buffer.alloc(8 * 1024 * 1024, 1)); await new Promise(resolve => setImmediate(resolve)); }
  }
  if (input.mode === "constant") return { kind: "answer", answer: input.value };
  return { kind: "abstain" };
}
export function step(input) {
  // Synthetic control transport: only forward an action explicitly supplied by a test.
  return input.controlAction ?? { action: "stop" };
}
