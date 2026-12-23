# M1-02 local evaluation harness

The harness implements the isolation, broker, accounting, registration, and result-recording foundation for [protocol 1.0.0](./protocol.md). Its exposed command is a **smoke test** with an abstaining fixture. It does not estimate solver success or complete M1-04.

## Run the smoke test

Requires Linux amd64, Docker with cgroup v2 counters readable by the operator, Node.js 24 for the host, installed dependencies, and a built workspace. Pull the immutable worker and Redis images used by the harness:

```bash
npm ci
npm run build
docker pull node@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8
docker pull redis@sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe
npm run test:bench
npm run bench:smoke -- --out artifacts/benchmarks/local-smoke
```

The output directory must be new. The default schedule runs one fresh case for each of 14 single-challenge configurations and one episode for each of 56 whole-form backend, scenario, and starting-type cells. Use `--stage`, `--config`, `--scenario`, `--backend`, and `--cases 1..10` to narrow or repeat a smoke cell. `--bundle DIR` selects a local bundle containing `main.mjs`; it is snapshotted before registration. The worker contract is `export async function solve({payload, configuration})` for a single challenge, or `export async function step({scenario, startingType, history})` returning a broker action for a whole-form episode. `initialize` is optional. The default fixture abstains; `probe` is only for isolation tests. The [M1-03 baseline bundles](../../benchmarks/solvers/README.md) can also be selected for diagnostic smoke runs.

## Boundaries and records

The solver runs as UID 65532 in a disposable Docker container with no network, a read-only root and code mounts, no added capabilities, no new privileges, a bounded tmpfs, one CPU, 512 MiB memory, and a PID limit. The scorer retains answers, challenge stores, Redis, local HTTP server, and protected-action counters outside that container. It passes only public payloads and responses to the worker. Container CPU and memory come from Linux cgroup v2 counters; the runner also charges its own CPU and the dedicated Redis service to stage totals. A missing counter makes the affected run incomplete. Docker isolation is a local experiment boundary, not a claim that arbitrary hostile code is safe against kernel or Docker vulnerabilities.

Each run registers `manifest.json` and its hash in `events.ndjson` before case generation. The manifest pins protocol/source/bundle/runtime/image hashes, configuration schedule, limits, and environment. The append-only journal records starts and closed-schema results. Each result contains timestamps, monotonic durations, HTTP status sequence, counts, measured worker resources, final type, outcome, and action count. Tokens, expected answers, cookies, request bodies, and secrets are excluded from stored results. `controls.json` records private positive/negative/replay checks and inspected sandbox policy without their oracle values. `summary.json` has explicit `not_run` and infrastructure counts. A terminated run can be sealed as incomplete with `node benchmarks/cli.mjs recover --out DIR`; recovery never invents lost CPU measurements or overwrites a completed summary.

The smoke CLI reports `protocolComplete: false` even when every transport slot completes. The 14,000 single-challenge and 5,600 whole-form evaluation cases, confidence intervals, and human study are later milestones. Do not interpret an abstaining fixture's 0 accepted cases as resistance evidence.

CI runs the Docker isolation tests and full 70-slot smoke separately on Node 24. See [M1-02 review](./m1-02-review.md) for observed local evidence and limits.
