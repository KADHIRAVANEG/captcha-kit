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
  console.log("Only harness smoke runs are available. Full M1-04 evaluation is deliberately unavailable before M1-03.");
} else if (command === "recover") {
  assert.ok(args.length === 2 && args[0] === "--out", "Usage: recover --out INCOMPLETE_RUN_DIRECTORY");
  console.log(JSON.stringify(Ledger.recover(resolve(args[1])), null, 2));
  process.exitCode = 1; // Recovered interrupted runs are incomplete, never evidence of efficacy.
} else {
  assert.equal(command, "smoke", "Only smoke is supported; this is not a full evaluation command");
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    assert.ok(["--stage", "--config", "--scenario", "--backend", "--cases", "--bundle", "--out"].includes(args[i]) && args[i + 1] && !args[i + 1].startsWith("--"), "Invalid CLI option/value");
    assert.ok(!Object.hasOwn(options, args[i]), "Duplicate CLI option");
    options[args[i]] = args[i + 1];
  }
  mkdirSync(resolve("artifacts/benchmarks"), { recursive: true });
  const abort = new AbortController();
  const interrupt = () => abort.abort();
  process.once("SIGINT", interrupt);
  process.once("SIGTERM", interrupt);
  const summary = await runSmoke({ signal: abort.signal, directory: options["--out"] ?? resolve("artifacts/benchmarks/smoke-" + Date.now()),
    bundle: options["--bundle"] ?? "benchmarks/fixtures/abstain", image: DEFAULT_IMAGE,
    selection: { stage: options["--stage"] ?? "all", cases: Number(options["--cases"] ?? 1),
      configurationIds: options["--config"] ? [options["--config"]] : null,
      scenarios: options["--scenario"] ? [options["--scenario"]] : null,
      backends: options["--backend"] ? [options["--backend"]] : null } });
  process.removeListener("SIGINT", interrupt);
  process.removeListener("SIGTERM", interrupt);
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.complete) process.exitCode = 1;
}
