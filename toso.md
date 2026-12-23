# Project completion checklist

Last updated: 2026-12-22. This file uses the requested name `toso.md` and serves as the project's TODO list.

Follow the phases, rationale, and exit gates in [roadmap.md](./roadmap.md). Checked tasks have evidence linked below; unchecked tasks remain unfinished. Existing capabilities are inventoried in the roadmap. Keep task IDs stable when copying them into GitHub issues.

## How to work this list

Start with M0, then M1. Keep one implementation task active at a time. Assign an owner before starting and mark a box only when reviewable evidence is attached to the issue/PR or a repository report. A changed file, a previous test run, or an intention to test is not sufficient evidence.

Use this task record:

| Field | Required content |
|---|---|
| ID and owner | Task ID below and accountable person |
| Status | Ready, in progress, blocked, review, or done |
| Dependencies | Required prior tasks or phase gate |
| Acceptance | Observable result that closes the task |
| Evidence | Report/PR/run links, commit, environment, and limitations |
| Follow-up | Remaining work, or none |

Priorities: **P0** establishes truthful scope and trustworthy checks; **P1** closes reliability, usability, and integration gates; **P2** prepares distribution and support. Release-critical security or access regressions take precedence regardless of phase.

## M0 — scope and CI baseline · P0

- [x] **M0-01** Record toolkit-first scope, audience, supported environments, non-goals, and owners. **Done when:** the scope decision is reviewed and linked here.
- [x] **M0-02** Establish CI for the actual candidate through a PR to `main` or an intentional trigger change. **Done when:** required run links refer to the reviewed commit.
- [x] **M0-03** Enable Redis-backed HTTP coverage in CI and expose critical skips. **Done when:** the two-instance Redis HTTP case executes in a recorded run.
- [x] **M0-04** Record a fresh clean-install/build/test baseline, including a build with no existing output. **Done when:** commit, environment, results, and any exclusions are documented.

### M0 execution record

Owner: KADHIRAVANEG (maintainer); implementation/evidence: Codex. Independent human review is not claimed.

| Task | Status | Evidence and remaining work |
|---|---|---|
| M0-01 | Done | [Scope decision](./docs/decisions/0001-toolkit-scope.md), reviewed for consistency with the roadmap and source declarations |
| M0-02 | Done | [Successful Node 22/24/26 candidate CI run](./docs/evidence/m0-baseline.md) on f0c2507 |
| M0-03 | Done | [Strict Redis evidence](./docs/evidence/m0-baseline.md): 73 library + 6 HTTP cases passed with zero skips in all CI jobs |
| M0-04 | Done | [Clean baseline report](./docs/evidence/m0-baseline.md): no initial dependencies/build output, full checks, browser tests, packaging |

**M0 gate: passed for f0c2507.** Scope is recorded, Features pushes trigger CI, required Redis integration cases execute, and the isolated baseline is documented. See [the evidence and its limits](./docs/evidence/m0-baseline.md).

## M1 — usefulness and solver evidence · P0

- [x] **M1-01** Write the evaluation protocol and permitted claims before tuning. **Done when:** attacker access, retries, budgets, configurations, sample sizes, and reporting rules are fixed.
- [x] **M1-02** Build the isolated local solver/scoring harness. **Done when:** solvers receive only public payloads and results include reproducible configurations and fresh evaluation cases.
- [x] **M1-03** Add guessing, math parsing, OCR, shape/color, slider-notch, and rotation baselines. **Done when:** every implemented challenge has an executable baseline and solver version record.
- [ ] **M1-04** Evaluate at least 1,000 fresh cases per type, including alternate/retry/session routes. **Done when:** success, time, cost, uncertainty, and cheapest complete-flow results are reported.
- [ ] **M1-05** Run the initial human usability study. **Done when:** at least 10 participants' completion/time/retry findings and sample/accessibility limitations are recorded with consent.
- [ ] **M1-06** Decide toolkit-only positioning or a measured protection experiment. **Done when:** each module is labeled and any protection target is declared before improvement.

### M1 execution record

Owner: KADHIRAVANEG (maintainer); specification/evidence: Codex. Independent human review and study participation are not claimed.

| Task | Status | Evidence and remaining work |
|---|---|---|
| M1-01 | Done | [Protocol 1.0.0](./docs/evaluation/protocol.md), [fixed JSON plan](./docs/evaluation/plan.v1.json), and [configuration/count review](./docs/evaluation/m1-01-review.md) |
| M1-02 | Done locally | [Harness guide](./docs/evaluation/harness.md) and [review evidence](./docs/evaluation/m1-02-review.md): isolation probes, broker controls, 70-slot smoke; CI verification pending |
| M1-03 | Done locally | [Versioned bundles](./benchmarks/solvers/README.md) and [review](./docs/evaluation/m1-03-review.md); hosted CI verification pending |
| M1-04 | In progress | [Random-family result](./docs/evaluation/results/README.md) completed and audited; task-baseline run remains active |
| M1-05 through M1-06 | Not started | Consented human study and positioning remain future work |

**M1 gate:** results guide investment. An easily solved challenge may remain a labeled demo; no module count or test count proves protection.

## M2 — verification and storage reliability · P1

- [ ] **M2-01** Review and document the candidate API/storage contract, `attempts`, data-version migration, and mixed-version deployments. **Done when:** intended compatibility and error semantics are explicit.
- [ ] **M2-02** Extend all-module correctness/concurrency tests. **Done when:** malformed, expired, replayed, wrong-type, answer-disclosure, tolerance-boundary, and 100-consumer cases meet the roadmap gate.
- [ ] **M2-03** Test real Redis interruption, timeouts, restart/recovery, TTL/state loss, and supported versions. **Done when:** fault reports show no authorization bypass and bounded request behavior.
- [ ] **M2-04** Measure and bound pending state, limiter identities, rendering allocations, and request concurrency. **Done when:** capacity/backpressure limits are implemented and documented.
- [ ] **M2-05** Review session/action binding, authorization, cookie/origin behavior, secret lifecycle, and proxy identity. **Done when:** concrete findings are resolved or the supported deployment scope is narrowed with evidence.

**M2 gate:** at most one validation success per token; invalid states cannot authorize an action; backend faults fail closed within the documented deadline.

## M3 — browser completion and accessibility · P1

- [ ] **M3-01** Add successful and unsuccessful browser-to-server submission tests for all seven types. **Done when:** geometry, crop/index, rotation, and placement mappings are correct without a shipped answer endpoint.
- [ ] **M3-02** Test refresh/submit/expiry races, stale responses, destroy, multiple widgets, and recovery. **Done when:** entered form data and usable focus survive the documented flows.
- [ ] **M3-03** Define and test the supported browser/environment matrix. **Done when:** promised Chromium/Firefox/WebKit support, mobile layout, zoom, and forced-color behavior have evidence or explicit exclusions.
- [ ] **M3-04** Run and document manual screen-reader and keyboard checks. **Done when:** the declared desktop and VoiceOver/Safari pairings have results and blocking issues are addressed.
- [ ] **M3-05** Define the alternative-flow policy with application guidance. **Done when:** the math weakness is explicit, needed non-CAPTCHA access is available, and the complete route is included in abuse evaluation.

**M3 gate:** users can complete a supported route; automated axe checks alone do not close manual accessibility work.

## M4 — real application and operations · P1

- [ ] **M4-01** Select a low-stakes pilot and its owner. **Done when:** outcome, users, permission, observation window, expected load, and rollback criteria are written down.
- [ ] **M4-02** Connect a real protected side effect with caller/purpose binding and application idempotency. **Done when:** correct execution and concurrent duplicate protection are demonstrated across two instances.
- [ ] **M4-03** Add aggregate operational metrics and retention rules. **Done when:** completion/errors/latency are observable without logging answers, raw tokens, secrets, or message bodies.
- [ ] **M4-04** Establish latency, capacity, timeout, and error budgets under a declared profile. **Done when:** targets are chosen before acceptance and measurements include tail latency and resource use.
- [ ] **M4-05** Run and review the pilot with rollback/outage exercises. **Done when:** representative observations, baseline comparison, access findings, incidents, and the owner's decision are recorded.

**M4 gate:** the integration works in a real application within agreed operating limits. Protection positioning also requires the predeclared effectiveness target to hold.

## M5 — focused improvement and beta · P1

- [ ] **M5-01** Rank measured failures and select a bounded improvement batch. **Done when:** every selected change points to a failed gate or observed user problem.
- [ ] **M5-02** Improve, relabel, or deprecate weak modules. **Done when:** decisions include fresh benchmark comparisons and migration guidance where needed.
- [ ] **M5-03** Repeat full-flow attacker and human/accessibility evaluation. **Done when:** reported gains survive fresh cases and do not create unacceptable access or completion regressions.
- [ ] **M5-04** Prepare a beta and collect two independent developer integrations. **Done when:** feedback and fixes are recorded; unavailable reviewers remain an explicit missing criterion.

**M5 gate:** beta scope and claims match evidence. No additional challenge family is required to close this phase.

## M6 — 1.0 packaging and publication · P2

- [ ] **M6-01** Finish the stable API, package scope, matching versions, docs, and migrations. **Done when:** no unresolved breaking contract change remains for the candidate.
- [ ] **M6-02** Attach all candidate evidence, including browser/manual/benchmark/pilot results. **Done when:** required checks pass on the candidate and no required case is silently skipped.
- [ ] **M6-03** Inspect and verify exact tarballs, licenses, exports, isolated installs, declarations, and checksums. **Done when:** artifacts and reports are tied to the reviewed commit.
- [ ] **M6-04** Confirm registry scope/access and perform deliberate prerelease/stable publication in dependency order. **Done when:** intended versions are published with traceable ownership; private workspaces remain excluded.
- [ ] **M6-05** Verify installation from the actual registry and publish support/release notes. **Done when:** a fresh consumer completes the supported server/browser/Redis flow and the corrective-release procedure is documented.

**M6 gate:** a new developer can install the supported release from the registry and reproduce its documented behavior. Local tarballs alone do not satisfy publication.

## M7 — maintenance and handoff · P2

- [ ] **M7-01** Name maintainers, triage/release owners, support boundaries, and a handoff path. **Done when:** responsibilities and practical response expectations are published.
- [ ] **M7-02** Assign regular issue/advisory/compatibility/benchmark review responsibilities. **Done when:** owners and cadence are agreed; automation is added only if deliberately requested.
- [ ] **M7-03** Establish deprecation, migration, contribution, and retrospective practices. **Done when:** another maintainer can reproduce release/support work from the documentation.

**M7 gate:** the supported toolkit enters maintenance with explicit ownership.

## Current verification commands

These commands already exist. Benchmark/load/manual-study tooling above is future work, not an available npm script.

```bash
npm ci
npm run build
npm test
npm run lint

docker compose up -d redis
REDIS_URL=redis://127.0.0.1:16379 npm run release:check
npx playwright install chromium
npm run test:browser
npm run release:pack
docker compose down
```

`release:check` requires Redis and registry access. It includes real Redis and HTTP tests but does not include browser or manual accessibility tests. Packaging creates local artifacts; publication is separate. See [testing](./docs/testing.md) and [releases](./docs/releases.md).

## Deferred work

These ideas are outside the 1.0 completion criteria. Add a separate proposal and evidence before promoting any of them into the required plan:

- Behavioral scoring/fingerprinting and additional challenge types.
- Audio challenge generation and broad localization.
- Framework wrappers, mobile SDKs, or a hosted service.
- Dashboards, billing, or organization management.
- Machine-learning training or a paid external-model evaluation service.

## Final completion record

Before marking the project complete, link the scope decision, current CI, solver report, manual accessibility report, pilot/operations report, package checksums, published installation evidence, and maintenance policy. Record any deliberately excluded functionality and remaining limitations.

The next actionable step is **M1-04**. M1-01 through M1-03 specify the experiment, exercise the local harness, and freeze baseline solvers; they do not complete the M1 evaluation gate. The full rationale and release scorecard are in [roadmap.md](./roadmap.md).
