# M1-02 harness review

Status: locally implemented and verified on 2026-12-23. Hosted CI for this change has not yet run. This is harness evidence, not a solver evaluation.

## Scope and checks

The harness snapshots a declared solver bundle, pins the Node 24 worker and Redis images by digest, registers a manifest before fresh case generation, and sends public payloads through a Docker worker. The scorer alone holds challenge state and protected-action evidence. The whole-form broker executes F0–F4 with one or two real demo instances, central request and jar caps, shared rate limiting, and private positive/negative/replay controls. Closed schemas and a journal preserve outcomes and missing slots without storing live tokens, answers, cookies, or message bodies.

Local checks from the working tree:

| Check | Result |
|---|---|
| `npm run test:bench` | 21 passed, 0 skipped; includes Docker isolation, CPU/wall/output/memory limits, broker routes, Redis control, journal recovery, and statistics |
| `npm run bench:smoke -- --out artifacts/bench-m1-02-final-smoke` | 70 planned, started, attempted, and finalized; 70 abstentions from the fixture; 0 infrastructure errors and 0 unrun slots |
| Smoke records | 70 timestamped results; 56 whole-form results have HTTP status sequences; 140 control/policy entries and no setup failures |
| `npm run build`; `npm run lint`; `git diff --check` | Passed |
| `npm test` | 69 passed; 4 Redis-dependent library tests skipped because this command had no `REDIS_URL`. Redis was exercised by the separate benchmark smoke. |

The final smoke manifest hash is `f743b105571bbc8e00d971c81253a5803019685300bbfa7e379cb626b9353c79`; its event journal hash is `e3a7398b3a6251d2cada7fff15023948a171adb063dc340fce00fca54825281d`. It used 18.292 stage CPU seconds and 32.795 stage wall seconds. The artifact is local, ignored by Git, and reflects a dirty working tree; a committed, hosted CI run is the reproducible verification for the final source revision.

## Limits and next work

The CLI exposes only smoke runs of 1–10 cases per cell. The fixture intentionally abstains, so the result cannot support a resistance or effectiveness claim. M1-03 must freeze real baseline solver bundles and their dependencies. M1-04 must add the full registered sample schedule and execute fresh cases at protocol size, then calculate the prescribed intervals and costs. M1-05 remains a separate consented human study. The CI job added with M1-02 will verify this harness on a hosted Linux runner once pushed.

The local isolation tests verify the intended Docker boundary and resource counters. They do not establish resistance to a kernel or Docker escape. CPU sampling has finite polling granularity; an overrun is recorded as a limit outcome. Interrupted runs and lost counters are marked incomplete, not converted to failed solver trials.
