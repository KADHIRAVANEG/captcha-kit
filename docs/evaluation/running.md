# Running the M1-04 automated evaluation

Protocol 1.0.0 remains the registered baseline. The `evaluate` command runs a complete family schedule; its source checkout must be clean and run on Linux x86_64 with Node 24 and Docker/cgroup v2. The random family has 7,000 single-challenge cases. The task-baseline family has 7,000 single-challenge cases and 5,600 whole-form episodes. Cases are generated after registration and are independent across families.

```bash
node benchmarks/cli.mjs evaluate --family random --out artifacts/benchmarks/m1-04-random
node benchmarks/cli.mjs evaluate --family task-baseline --out artifacts/benchmarks/m1-04-task
```

Run these sequentially on the same host. The command registers a manifest and schedule before generation, then writes `events.ndjson` continuously. It stops a stage on budget exhaustion or an infrastructure failure, marking remaining slots `not_run`. `summary.json` records `protocolComplete` only when all required slots finish with complete resource accounting. `report.md` prints per-cell outcomes and Wilson intervals only for complete independent single-challenge cells; campaigns have no binomial intervals. The report does not include human-study findings.

Do not restart a partial run against the same live tokens. Preserve its directory; `node benchmarks/cli.mjs recover --out DIR` seals a crashed run as incomplete. New attempts need a new registered run and fresh cases. Artifacts contain safe hashes, outcome metadata, and timing; do not publish local files without checking their contents. In particular, the manifest and result schemas forbid raw answers, tokens, cookies, and request bodies.

Before publishing a finished family, run `node benchmarks/audit.mjs DIR`. The audit checks the manifest registration hash, event journal hash, protocol and bundle inventories, all scheduled IDs and outcome counts, controls, and completeness flag. A failed audit means the run needs investigation; do not present it as completed evidence.

The complete two-family campaign can take hours because the protocol preserves the 60-hit-per-minute application limiter and honors `Retry-After` in each episode. The stage caps are 24 CPU hours each, 48 hours for single-case wall time, and 24 hours for whole-form wall time. An exceeded cap is an incomplete result, not a smaller successful sample. The project remains toolkit-first until M1-04 and the separate M1-05 human study support a positioning decision.
