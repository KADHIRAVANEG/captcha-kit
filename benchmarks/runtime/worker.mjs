// Trusted transport only. This file contains no scoring state or expected answers.
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
const send = value => process.stdout.write(JSON.stringify(value) + "\n");
try {
  const solver = await import(pathToFileURL("/solver/main.mjs"));
  if (typeof solver.initialize === "function") await solver.initialize();
  send({ kind: "ready", version: 1, node: process.version });
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of input) {
    const request = JSON.parse(line);
    if (!["solve", "step"].includes(request.method) || typeof solver[request.method] !== "function") {
      send({ id: request.id, ok: false });
      continue;
    }
    send({ kind: "received", id: request.id });
    try {
      send({ id: request.id, ok: true, output: await solver[request.method](request.input) });
    } catch { send({ id: request.id, ok: false }); }
  }
} catch { process.exitCode = 1; }
