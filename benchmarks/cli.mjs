import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { runSmoke } from "./lib/runner.mjs";
import { Ledger } from "./lib/records.mjs";
import { DEFAULT_IMAGE } from "./lib/platform.mjs";
const args = process.argv.slice(2);
const command = args.shift() ?? "help";
if (command === "help") {
  console.log("node benchmarks/cli.mjs smoke [--stage single|whole|all] [--config ID] [--scenario F0..F4] [--backend memory-single-instance|redis-two-instance] [--cases 1..10] [--bundle DIR] [--out NEW_DIRECTORY]");
  console.log("node benchmarks/cli.mjs evaluate --family random|task-baseline --out NEW_DIRECTORY [--seed STRING]");
} else if (command === "recover") {
  assert.ok(args.length === 2 && args[0] === "--out", "Usage: recover --out INCOMPLETE_RUN_DIRECTORY");
  console.log(JSON.stringify(Ledger.recover(resolve(args[1])), null, 2));
  process.exitCode = 1; // Recovered interrupted runs are incomplete, never evidence of efficacy.
} else {
  assert.ok(["smoke", "evaluate"].includes(command), "Unknown benchmark command");
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    assert.ok(["--stage", "--config", "--scenario", "--backend", "--cases", "--bundle", "--out", "--family", "--seed"].includes(args[i]) && args[i + 1] && !args[i + 1].startsWith("--"), "Invalid CLI option/value");
    assert.ok(!Object.hasOwn(options, args[i]), "Duplicate CLI option");
    options[args[i]] = args[i + 1];
  }
  if (command === "evaluate") {
    assert.ok(["random", "task-baseline"].includes(options["--family"]), "Specify a frozen solver family");
    assert.ok(options["--out"], "Evaluation requires a new output directory");
    assert.ok(Object.keys(options).every(key => ["--family", "--out", "--seed"].includes(key)), "Evaluation uses the complete fixed schedule");
  }
  mkdirSync(resolve("artifacts/benchmarks"), { recursive: true });
  const abort = new AbortController();
  const interrupt = () => abort.abort();
  process.once("SIGINT", interrupt);
  process.once("SIGTERM", interrupt);
  const summary = await runSmoke({ signal: abort.signal, mode: command === "evaluate" ? "evaluation" : "smoke",
    directory: options["--out"] ?? resolve("artifacts/benchmarks/smoke-" + Date.now()),
    bundle: command === "evaluate" ? (options["--family"] === "random" ? "benchmarks/solvers/random" : "benchmarks/solvers/task-v1") : options["--bundle"] ?? "benchmarks/fixtures/abstain", image: DEFAULT_IMAGE,
    selection: { stage: options["--stage"] ?? "all", cases: Number(options["--cases"] ?? 1),
      configurationIds: options["--config"] ? [options["--config"]] : null,
      scenarios: options["--scenario"] ? [options["--scenario"]] : null,
      backends: options["--backend"] ? [options["--backend"]] : null, seed: options["--seed"] } });
  process.removeListener("SIGINT", interrupt);
  process.removeListener("SIGTERM", interrupt);
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.complete || (command === "evaluate" && !summary.protocolComplete)) process.exitCode = 1;
}
