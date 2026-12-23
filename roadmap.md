# Roadmap to a complete captcha-kit release

Last updated: 2026-12-18. Planning baseline: `e50e279` on `Features`.

This roadmap defines the work from the current 0.2.0 candidate to a supported 1.0 toolkit. Use [toso.md](./toso.md) as the working checklist. Task IDs are shared between the two documents; complete a task only when its stated evidence exists.

## 1. Product goal and definition of completion

Build a modular, self-hosted challenge toolkit that developers can install, integrate, operate, and extend with predictable behavior. The initial audience is Node.js developers adding low-stakes friction to forms or experimenting with custom challenges.

A complete 1.0 release has a stable server/browser/storage contract, a tested application integration, usable keyboard and alternative flows, reproducible packages, and an explicit maintenance policy. Claims about abuse prevention must be supported separately by measurements of the entire deployed flow.

There are two possible product outcomes:

| Outcome | What can be promised | Required evidence |
|---|---|---|
| Stable challenge toolkit | Reliable generation, one-use validation, documented integration and extension points | Correctness, integration, accessibility, operations, and release gates below |
| Measured abuse-mitigation component | Reduction against specified bots under a specified configuration | All toolkit gates plus solver benchmarks and a real pilot with an agreed effectiveness target |

The toolkit can reach 1.0 with honestly labeled weak or experimental challenges. If the protection experiment fails, remove broad resistance claims and complete the useful toolkit rather than adding more challenge types indefinitely. A successful demo or large test count does not establish bot resistance.

### Required for 1.0

- Stable, documented interfaces and predictable errors across every supported package.
- One successful validation at most per token, including concurrent requests across instances.
- Rejection of invalid, malformed, expired, and replayed submissions; backend failures never authorize the protected action.
- A reference integration that binds tokens to the intended caller/action and demonstrates the application boundary.
- A documented accessible route, manual assistive-technology results, and a clear account of remaining barriers.
- At least one real application pilot, a measured operating envelope, and a rollback procedure.
- Publicly installable matching packages, clean-install verification, upgrade notes, ownership, and a support policy.
- Published benchmark results and limitations, even if the results demonstrate easy automated solving.

### Outside the required scope

Behavioral fingerprinting, an audio CAPTCHA engine, dashboards, managed hosting, billing, mobile SDKs, framework wrappers, machine-learning training, and new challenge families are optional future work. None is a prerequisite for finishing this release. The behavioral workspace stays private unless a later proposal demonstrates value, accessibility, privacy, and maintenance feasibility.

## 2. Starting point

The following capabilities exist in the inspected source. This is an implementation inventory, not a claim that checks were rerun when this roadmap was written.

| Area | Existing work | Remaining evidence or decision |
|---|---|---|
| Server modules | Math, text, slider, rotate, image-select, odd-one-out, drag-drop | Solver resistance, visual solvability, configuration edge cases |
| Core | Cryptographic tokens, atomic store consumption, expiry, option/input guards | Contract stabilization, abuse/resource bounds, broader concurrency tests |
| Redis | GETDEL storage and a Lua sliding-window limiter | Real disconnect/recovery tests and operating limits |
| Browser | Native controls, refresh/error/expiry handling, math alternative | Manual screen-reader evidence, broader browser coverage, visual end-to-end success |
| Demo | Session binding, origin checks, bounded JSON bodies, validation before action | Real persistence integration, action idempotency and operational behavior |
| Packaging | Ten public workspaces at 0.2.0, dual module exports and declarations | Reviewed publication and install from the registry |
| CI | Node 22/24/26 matrix, Redis library tests, Chromium job | Current branch coverage and Redis-backed HTTP coverage |
| Documentation | API, integration, browser, Redis, testing, release guides | Results, maintenance policy, and evidence-driven updates |

Gaps observed at the original planning baseline (see [the live checklist](./toso.md) for current status):

- [CI](./.github/workflows/ci.yml) triggers on pushes to `main` and pull requests targeting `main`; a push to `Features` alone does not run this workflow.
- The HTTP test step lacks `REDIS_URL`, so its two-instance Redis case is skipped in CI.
- [Browser tests](./tests/browser/demo.spec.mjs) submit a correct math answer, but do not yet prove correct submission for every visual mode.
- [Redis outage coverage](./packages/redis/src/redis.test.ts) includes a rejecting fake backend; it does not prove behavior during a real connection loss.
- [Release checks](./scripts/release-check.mjs) omit browser tests; the documented release process runs them separately.
- No dedicated solver benchmark, pilot report, or manual accessibility report is present in the current source.

## 3. Delivery sequence

The phase order is driven by dependencies, not calendar dates. For a single maintainer, use one active implementation task at a time and a weekly review. Dates should be assigned after the first benchmark and pilot scope are known.

| Phase | Milestone | Depends on | Exit decision |
|---|---|---|---|
| M0 | Scope and trustworthy CI | Current source | Baseline and intended claims recorded |
| M1 | Evidence of human and automated solvability | M0 | Toolkit-only or protection experiment selected |
| M2 | Stable verification and storage behavior | M0; M1 informs priorities | Reliability gates pass |
| M3 | Usable browser and alternative flow | M0; M2 for final integration | Accessibility/browser gates pass |
| M4 | Real application and operating envelope | M1, M2, M3 | Pilot is safe to continue or needs redesign |
| M5 | Focused improvement and beta | M1, M4 | Scope and public claims are supported |
| M6 | Reproducible 1.0 release | M2–M5 | All required evidence is attached to the candidate |
| M7 | Supported project | M6 | Maintenance responsibilities are operational |

Run a small initial human usability study in M1 before significant visual redesign. Run the more complete manual accessibility checks in M3. M2 and M3 can proceed independently where their work does not change shared contracts.

## 4. Phase M0 — scope, baseline, and CI

**Purpose:** make future work reviewable and ensure green checks refer to the actual candidate.

- **M0-01 — Approve scope.** Record toolkit-first positioning, target users, supported environments, and excluded work in a short decision document. Assign the maintainer and task reviewers where available.
- **M0-02 — Establish GitHub verification.** Open or update a pull request from `Features` to `main`, or deliberately adjust branch triggers. Do not merge until required checks pass on the reviewed commit. Record the commit and run links.
- **M0-03 — Close CI gaps.** Pass `REDIS_URL` to HTTP tests, make skipped critical integration tests visible, and retain relevant reports on failure. Verify that Redis-backed two-instance HTTP tests actually execute.
- **M0-04 — Capture a fresh baseline.** From a clean checkout/install, run the documented checks and record runtime, OS, fonts, Redis version, package versions, and the commit tested. Confirm builds succeed without existing `dist` directories. Avoid treating previous local results as current evidence.

**Deliverables:** scope decision, reviewed CI change, baseline report, and a populated checklist.

**Exit gate:** relevant CI runs exist for the candidate, all required current tests pass, and no critical test is silently skipped. Package publication remains a later deliberate step.

## 5. Phase M1 — benchmark before adding features

**Purpose:** learn which parts provide practical value and which are straightforward demonstrations.

M1-01 is specified in [protocol 1.0.0](./docs/evaluation/protocol.md) and its [fixed plan](./docs/evaluation/plan.v1.json). M1-02 has a [local isolated harness](./docs/evaluation/harness.md); M1-03 has [versioned baseline bundles](./benchmarks/solvers/README.md). M1-04 is in progress: the [random-family result](./docs/evaluation/results/README.md) is complete, while the task-baseline run remains active.

A [network-aware protocol proposal](./docs/evaluation/network-layer-proposal.md) is a separate future experiment. It does not revise the registered M1-04 plan or combine network effects with local solver difficulty.

- **M1-01 — Define the evaluation protocol.** Specify attacker access, request/retry budget, challenge configuration, hardware, sample sizes, confidence reporting, and allowed claims before tuning. Separate protocol failures, guess success, automated solving, and legitimate-user friction.
- **M1-02 — Build a local benchmark harness.** Generate fresh synthetic challenges and expose only public payloads to isolated solver processes. The scoring harness may hold private answers; solvers must not import the store, server internals, or scoring oracle. Keep development examples separate from a fresh evaluation set. Store configurations, solver versions, and results so experiments are repeatable.
- **M1-03 — Implement baseline solvers.** Cover random guessing, public-payload arithmetic parsing, text OCR, shape/color classification for selection/grouping/odd-one-out, notch detection for sliders, and orientation detection for rotation. Start with simple local techniques. External model evaluation is optional, with an explicit cost/data decision first.
- **M1-04 — Measure the complete flow.** Evaluate refreshes, retries, fresh sessions, alternative selection, and the cheapest allowed challenge. A visual challenge is not effective protection if a bot can select an easier alternative and complete the same action. Use at least 1,000 independently generated cases per type for the initial automated comparison, including default and representative supported configurations; report uncertainty and failure counts.
- **M1-05 — Run an initial human study.** Use at least 10 consenting participants as a formative study, including keyboard and assistive-technology users where possible. Report sample limitations. Measure completion, abandonment, solve time, retries, and access barriers; do not present a small convenience sample as a population estimate.
- **M1-06 — Make the positioning decision.** Publish per-module results and decide which modules are demos, experimental friction, or candidates for a protection experiment. Set an explicit numerical pilot effectiveness target if pursuing protection. Easy solving is a result to disclose, not a reason to hide the benchmark.

**Evidence location:** `benchmarks/` contains the M1-02 harness; `docs/evaluation/` contains the protocol, harness guide, and reviews. M1-04 results remain future work.

**Exit gate:** every implemented type has an automated result, human usability findings exist, fallback weaknesses are measured, and the chosen positioning is recorded. No broad bot-resistance claim is allowed by this phase alone.

## 6. Phase M2 — verification, storage, and resource reliability

**Purpose:** stabilize the library boundary before a real application depends on it.

- **M2-01 — Freeze the candidate contract.** Review payload/answer typing, error semantics, token type checks, wrong-type consumption, expiry boundaries, and store responsibilities. Decide the future of unused `attempts`. Specify serialized-state versioning/migration and mixed-version deployment behavior before changing Redis data formats.
- **M2-02 — Extend adversarial correctness tests.** Cover concurrent reuse across all modules, wrong/malformed inputs, cross-type attempts, exact expiry, boundary configuration, pixel/angle tolerance edges, and payload answer disclosure. Use at least 100 concurrent consumers for the explicit concurrency gate. Document one-attempt guessing probabilities where applicable.
- **M2-03 — Test real backend faults.** Disconnect/restart Redis, interrupt a request, exercise command timeouts and recovery, and verify that lost/evicted state cannot authorize an action. Document behavior after an ambiguous consumed-token response. Test declared minimum and target Redis versions and decide acceptable clock-skew assumptions.
- **M2-04 — Bound resource use.** Measure and bound pending challenges, limiter identities, image generation work, concurrent requests, response/body size, and cleanup behavior. Apply generation/submission throttles before expensive work. Define backpressure and overloaded-service responses; ensure untrusted options cannot request unbounded allocations.
- **M2-05 — Review the integration security boundary.** Check session/action binding, secret handling/rotation, origin/cookie behavior, trusted-proxy identities, and authorization ordering. Make supported deployment assumptions explicit. Fix concrete issues and add regression evidence rather than adding unrelated mechanisms.

**Exit gate:** invalid submissions never authorize an action; one token yields at most one success under concurrency; real backend faults fail closed within the documented request deadline; and capacity/compatibility limits are documented.

## 7. Phase M3 — browser usability and accessible alternatives

**Purpose:** make the documented user flow work for people, rather than merely rendering controls.

- **M3-01 — Prove visual end-to-end correctness.** Test correct and incorrect submissions for all seven types through browser, HTTP, and store. Test slider scaling and center coordinates, rotation direction/wraparound, grid cropping/indexing, and category placement mapping. Private answers may be supplied by isolated test fixtures, never a shipped answer endpoint.
- **M3-02 — Cover lifecycle races.** Test stale/out-of-order loads, refresh while submitting, expiry while typing/submitting, destroy during load, network rejection, multiple widgets, and host-form recovery. Preserve form input and focus and ensure the widget never reports verification based only on local state.
- **M3-03 — Define supported browsers.** Run the supported flow in Chromium, Firefox, and WebKit before promising support for all three. Include narrow viewports, zoom, high contrast/forced colors, reduced motion, and native control interaction. Document explicit exclusions if a platform cannot be supported yet.
- **M3-04 — Record manual accessibility results.** At minimum, test a desktop screen-reader/browser pairing and a VoiceOver/Safari pairing where available, plus keyboard-only use. Check labels, instructions, status announcements, negative math answers, timing, refresh, focus, and recovery. Track blocking barriers by environment.
- **M3-05 — Set alternative-flow policy.** Explain that math is readable but weak protection and not universally accessible. Define an application-owned nonvisual/non-CAPTCHA route where the service needs one. If a stronger policy is introduced, test the complete alternative route with the same abuse model and obtain user feedback before imposing it.

**Exit gate:** supported browser flows complete correctly, there are no known blocking barriers in the declared manual test matrix without a usable alternative, and claims precisely match the tested scope. Automated axe results alone cannot close this gate.

## 8. Phase M4 — real application pilot and operations

**Purpose:** validate adoption, operational cost, and actual integration behavior.

- **M4-01 — Choose one pilot.** Start with a low-stakes contact/feedback form or similar reversible operation. Name the application owner, desired outcome, eligible users, observation window, expected load, and rollback criteria. Obtain permission before handling real user data or traffic.
- **M4-02 — Connect a real protected action.** Validate and perform the action in one server request, bind tokens to the right caller/purpose, and use the application's authorization and idempotency/transaction rules. Demonstrate that concurrent duplicate submissions cannot repeat the side effect merely because of a race. Test through two instances sharing Redis.
- **M4-03 — Instrument with minimal data.** Track aggregate issuance, valid/invalid/expired/rate-limited outcomes, backend/render errors, completion/abandonment, and latency. Do not log answers, raw tokens, signing secrets, or message contents. Define retention and explain any collection of identity information.
- **M4-04 — Establish an operating envelope.** Measure cold/warm generation, validation, memory, CPU, Redis commands, and tail latency at representative sizes/concurrency. Record hardware and networking. Choose explicit latency, capacity, timeout, and error budgets before acceptance; baseline observations must not be retrospectively relabeled as targets.
- **M4-05 — Review the pilot.** Observe at least two representative weeks as a proposed initial window, extending if traffic is too low. Compare with a documented baseline or controlled test, distinguish abuse from legitimate rejection, and record operational incidents. Exercise outage and rollback procedures with the application owner.

**Exit gate:** the real action works without observed verification-related duplication, agreed operating budgets hold, the accessibility route works, and the owner can disable or roll back the integration. For a protection claim, the predeclared effectiveness target must also be met with sufficient observations; otherwise narrow the positioning.

## 9. Phase M5 — focused improvements and beta decision

**Purpose:** invest in measured weaknesses without turning the project into an endless feature list.

- **M5-01 — Prioritize measured gaps.** Rank findings by user harm, correctness, ease of automated solving, integration friction, and maintenance cost. Choose a small set of improvements tied to specific failed gates.
- **M5-02 — Improve or downgrade modules.** Apply targeted rendering/content or policy changes only when evidence predicts a benefit. Compare against the same protocol and a fresh evaluation set. If a module stays trivial, retain it as a labeled demo, make it opt-in, or deprecate it with migration guidance.
- **M5-03 — Rerun whole-flow evaluation.** Recheck both attacker success and human effort, including the accessible route. Reject changes that improve a benchmark by making legitimate completion or access unacceptable. Publish negative results too.
- **M5-04 — Cut a beta candidate.** Resolve release-blocking regressions, fix the supported package/API scope, and ask at least two developers other than the maintainer to integrate from the written instructions. If reviewers are unavailable, record that as missing evidence rather than marking adoption verified.

**Exit gate:** beta scope, remaining limitations, regression results, and independent integration feedback are documented. Toolkit-only positioning is an acceptable outcome. Fingerprinting or additional challenge families require a separate later proposal.

## 10. Phase M6 — stable release and distribution

**Purpose:** make a release another developer can reproduce, install, and upgrade.

- **M6-01 — Complete the public contract.** Resolve breaking changes before 1.0, document types/defaults/errors/limits, and align all scoped versions and internal dependencies. Keep private/incomplete workspaces excluded. Verify documentation against actual behavior.
- **M6-02 — Produce release evidence.** Run clean CI on the candidate and record test reports, benchmark/pilot/manual-accessibility reports, dependency audit, and unresolved limitations. The browser gate remains a separate required step while `release:check` excludes it. Any skipped required test blocks release acceptance.
- **M6-03 — Verify artifacts.** Pack all intended packages, inspect contents/licenses/exports, test isolated ESM/CommonJS installation and declarations, and generate checksums. Tie artifacts and reports to the exact reviewed commit. Rebuild after any relevant change.
- **M6-04 — Establish distribution access.** Confirm scope/name ownership and maintainer access before publishing. Use appropriately scoped credentials or trusted publishing where supported. First validate an experimental/prerelease distribution path; publish core before dependent packages. Registry publication, merge, and tagging are explicit maintainer actions.
- **M6-05 — Verify the published release.** Install matching published versions into a new project, exercise the protected form and Redis flow, verify migration notes, and publish release notes with support/limitations. Document rollback or corrective-version procedures; do not assume immutable package versions can be overwritten.

**Exit gate:** 1.0 packages install from the intended registry, all required gates are satisfied or the advertised scope has been explicitly narrowed to an acceptable supported product, and the exact released artifacts/commit are traceable. Do not waive token correctness, session/action integration, or a usable access route to meet a date.

### Version progression

0.2.0 is currently an unreleased local candidate. It can be shipped as an explicitly experimental release after its current correctness and distribution checks pass. Use subsequent 0.x or prerelease versions for breaking changes and feedback. Choose actual version numbers at release time; this roadmap does not assert that versions have been published.

1.0 marks the supported toolkit contract. It does not retroactively prove that every visual challenge is secure against bots.

## 11. Phase M7 — maintenance and handoff

- **M7-01 — Name maintainers and support expectations.** Assign triage/release ownership, vulnerability handling, supported versions/environments, and practical response expectations. Provide a handoff path if the primary maintainer becomes unavailable.
- **M7-02 — Establish recurring maintenance.** Review dependency advisories and incoming issues regularly, rerun compatibility and solver measurements after relevant changes, and record release decisions. These are proposed responsibilities; no automated schedules are created by this document.
- **M7-03 — Keep scope bounded.** Maintain deprecation/migration policy, issue templates, contribution guidance, and a short release retrospective. Archive unsupported modules when necessary instead of promising indefinite support.

**Exit gate:** another maintainer can reproduce the release and operate the support process using repository documentation. After that, the project enters maintenance rather than remaining permanently unfinished.

## 12. Release scorecard

Each row needs an owner, target, evidence link, tested commit/configuration, and status. Suggested numeric targets below are starting proposals for this project, not industry standards or achieved results.

| Area | Acceptance target | Evidence |
|---|---|---|
| Correctness | Zero successful malformed/expired/replayed submissions in the defined test set; at most one success among 100 concurrent consumers | Automated regression and Redis/HTTP reports |
| Backend failure | Zero authorization during faults; responses/recovery within a deadline chosen before testing | Real fault-injection report |
| Human usability | Propose at least 90% completion of one supported route within 60 seconds in the declared study; no unaddressed blocking access barrier | Formative study and manual accessibility reports, with sample limits |
| Solver resistance | Report success, cost, and time for every type and the cheapest whole-flow route; protection target chosen before improvement | Protocol, solver versions, fresh-case results, and uncertainty |
| Performance | Explicit p95/p99 latency and resource budgets under a declared load/hardware profile | Baseline and load-test report; no guessed universal SLA |
| Pilot | Real action verified, no observed verification-related duplicate effects, outcome compared with baseline | Pilot and rollback reports |
| Distribution | Matching registry packages install and validate in a clean consumer | Candidate/published install reports and checksum manifest |
| Maintenance | Named ownership, support boundaries, and release/deprecation process | Maintainer and support documents |

If the proposed usability target is unsuitable, revise it with reasons before the acceptance study. A small sample with 90% completion is preliminary evidence, not a statistical guarantee. If any effectiveness target remains undecided, keep the protection claim undecided as well.

## 13. Execution and completion rules

Use the shared task IDs in issues and pull requests. Each task should record: owner, status, dependency, intended change, acceptance evidence, tested commit, and follow-up. Suggested statuses are `ready`, `in progress`, `blocked`, `review`, and `done`; unchecked boxes in `toso.md` mean unfinished regardless of prose status.

Review weekly: close tasks with evidence, resolve or describe blockers, and choose the next smallest useful task. Update this roadmap when scope or gates change and explain why. Avoid hard deadlines until the work is estimated; meeting an arbitrary date is not a release criterion.

The next work follows the live completion state in [toso.md](./toso.md), with M0 evidence preceding the benchmark protocol and harness in M1. Do not start another challenge family before those decisions.

## Related guides

- [Action checklist](./toso.md)
- [Documentation index](./docs/README.md)
- [API](./docs/api.md) and [application integration](./docs/integration.md)
- [Browser/accessibility](./docs/browser.md) and [Redis](./docs/redis.md)
- [Testing](./docs/testing.md) and [release procedure](./docs/releases.md)
- [Contribution guide](./Contributing.md) and [security policy](./SECURITY.md)
