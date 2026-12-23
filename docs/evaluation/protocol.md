# Evaluation protocol: captcha-kit M1

Protocol ID: **captcha-kit-m1-v1**. Version: **1.0.0**. Date: **2026-12-22**.
Task: **M1-01**. Status: **specified; evaluation has not run**.

Normative parameters are in [plan.v1.json](./plan.v1.json). This document defines their meaning. If prose and JSON disagree, stop before running and correct the inconsistency with a recorded revision; do not choose whichever is easier.

The reviewed source baseline is `72fc94a865240ea87d20f383337ca47383d47d93`. It identifies the code inspected while writing this protocol, not a benchmarked release. Each future evaluation must record its own exact generator, harness, solver, and application commits.

## 1. Questions and permitted outcomes

Evaluate three different questions:

1. Can software solve the public challenges within a fixed local compute budget?
2. Can software complete the protected action through the available picker, alternative, retry, and session routes?
3. Can people complete a supported route with acceptable effort, including keyboard and assistive-technology use?

Keep validation correctness separate from solving difficulty. A correct random guess is a successful solve, not a validation bug. An accepted answer outside the validator's intended rules is a correctness defect, not an impressive solver result.

This is a baseline evaluation for the [toolkit-first scope](../decisions/0001-toolkit-scope.md). It does not set a production bot-blocking target. The initial decision is whether modules are useful demonstrations, experimental friction, or candidates for a separately measured protection experiment.

## 2. Authority, boundaries, and roles

Run only against generated synthetic cases and local endpoints controlled by this project. Do not send traffic to third-party CAPTCHA services or real protected applications. No paid service, external model, GPU, participant recruitment, or real user-data collection is authorized by preparing this document.

The maintainer owns protocol changes and publication. The harness operator implements and runs the experiment. Solver authors may know the open-source generator algorithm and use development cases. Human-study participants and independent reviewers must be real people; none are assigned or counted by this protocol.

Token generation, session signing, cryptographic primitives, and their mathematical security are outside the evaluation objective. Keep their implementations unchanged. The experiment evaluates noncryptographic challenge content and ordinary application behavior.

## 3. Access model and isolation

### Solver-visible information

- The public challenge payload: token, expiry, type, and client data.
- Public source, this protocol, configuration distributions, and committed development examples.
- In whole-form episodes, normal HTTP response bodies/status/headers and cookies delivered to that solver's own session.
- Feedback from its own permitted submissions, within the scenario budget.

### Information that must remain private

Expected answers, stored challenge state, signing secrets, server process memory, Redis contents, harness oracle files, other participants' data, and evaluation outcomes not yet released.

The scorer and solver run in separate processes with enforced isolation. The solver gets read-only declared code/assets, a disposable writable directory, a minimal environment, resource limits, and no network. It must not mount the repository's private scoring directory, Docker socket, host home, or Redis socket. A parent process alone is not evidence of isolation: M1-02 must demonstrate denied access to private files, secrets, and network.

A trusted broker performs allowlisted local HTTP requests for whole-form episodes. It exposes normal public results while retaining server secrets. It enforces budgets centrally, including requests from restarted workers. Solvers must not create additional processes or outbound connections to escape the quotas.

The scorer may use private answers for sanity checks and diagnosis. Solvers never receive them, and no answer/debug endpoint is added to the shipped demo.

## 4. Freeze rules and reproducibility

Before evaluation begins, register a run manifest containing:

- Protocol version and SHA-256 of the exact plan bytes.
- Source commits and dirty-tree status; primary runs require clean trees.
- Solver entry points, source/model/asset hashes, dependency versions, and random-policy definitions.
- Exact Node, Redis, sharp/native renderer, operating-system, font, and browser versions where applicable.
- CPU model, available RAM, resource-limit mechanism, container image digests, and CPU scheduling settings.
- Configuration/campaign order, selection-policy version, and a recorded scheduling seed.
- Sample counts, stage caps, timestamps, intended report location, and operator.

Anchor the manifest hash in a commit or timestamped run-start record before generating any held-out input; include that reference in the report.

Use Linux x86_64, Node 24, Redis 7 for the Redis arm, one CPU core and 512 MiB per solver worker, concurrency one, and no GPU. Exact patch versions and physical hardware must be registered before data generation. Timing comparisons require the same environment; do not present different hosts as a before/after improvement.

The scheduling seed controls only ordering and random baseline policies. Do not seed, replace, or weaken production token/challenge randomness to obtain repeatable fixtures.

Generate evaluation cases just in time with the actual challenge modules and fresh state. Different solver families receive independently generated cases from the same configuration distribution; these are not paired observations. Retained public synthetic inputs can reproduce solver predictions, but cannot make an expired token a fresh live validation. Repeating live evaluation requires new cases.

Allow 50 development cases per configuration per solver family and five warm-up cases per configuration. These are excluded from evaluation counts. Freeze solver versions and tuning before generating evaluation inputs. The scorer withholds single-challenge acceptance/outcome feedback until the frozen run finishes; only the registered whole-form policy may use its own in-episode HTTP feedback. No training or parameter selection on held-out results. A changed solver starts a new registered run with fresh cases; retain the previous result.

## 5. Configuration matrix

There are 14 configurations: default and variant for each of seven types. Options in the JSON are explicit, including `ttlMs: 300000` for every cell. Variants are representative supported settings, not claims of greater difficulty or coverage of every boundary.

| Type | Default | Variant |
|---|---|---|
| math | maxOperand 10; operators +, - | maxOperand 20; operators +, -, * |
| text | length 6; width 200; height 70 | length 8; width 260; height 90 |
| slider | width 300; height 150; pieceSize 40; toleranceX 6 | width 360; height 180; pieceSize 48; toleranceX 6 |
| rotate | size 200; toleranceDeg 8; minOffsetDeg 60 | size 240; toleranceDeg 5; minOffsetDeg 90 |
| image-select | itemCount 9; cellSize 60; minMatches 2; maxMatches 7 | itemCount 12; cellSize 60; minMatches 3; maxMatches 8 |
| odd-one-out | itemCount 6; cellSize 60; variant color | itemCount 8; cellSize 60; variant shape |
| drag-drop | itemCount 6; zoneCount 3; itemSize 50 | itemCount 8; zoneCount 4; itemSize 60 |

Both text profiles use `ABCDEFGHJKMNPQRSTUVWXYZ23456789`. The default profiles match the inspected source defaults. The complete answer formats and coordinate conventions are in [the API reference](../api.md).

The matrix intentionally excludes invalid configuration, extreme resource limits, TTL boundary testing, and backend faults. Those belong to correctness/capacity testing in M2 and M4. They must not be blended into solve-rate denominators.

## 6. Solver families and fixed budgets

### Required families

**random:** a content-blind guessing baseline with a registered PRNG seed and these fixed candidate distributions:

- Math: a uniform integer from `1 - maxOperand` through the maximum permitted result bound: `2 * maxOperand`, or its maximum with `maxOperand * maxOperand` when multiplication is enabled.
- Text: independent uniform characters from the configured charset at its configured length.
- Slider: a uniform integer from `pieceSize` through `width - pieceSize`.
- Rotate: a uniform integer angle from 0 through 359.
- Image-select: select each displayed item independently with probability 0.5.
- Odd-one-out: one uniformly selected displayed index.
- Drag-drop: independently select one uniform zone for each item.

**task-baseline:** one frozen implementation per type using public arithmetic parsing, local OCR, or simple image/geometry classification appropriate to that type. M1-03 implements these methods. Register exactly which OCR assets and dependencies are used. This protocol supplies no solver implementation.

### Resource limits

| Limit | Value |
|---|---|
| Per solver attempt | 5 CPU seconds; 10 elapsed seconds; whichever limit is reached first |
| Worker resources | One CPU core; 512 MiB; one worker at a time; no GPU/network |
| Worker/model startup | At most 60 elapsed seconds per worker, logged separately |
| Public input / answer output | At most 8 MiB input; 8 KiB JSON output |
| Single-challenge budget | One generated challenge and one submitted answer |
| Whole-form solver budget | At most 15 CPU seconds and 30 solver elapsed seconds across the episode, still respecting each attempt limit |
| External calls/spend | Zero |

Use one warm worker per solver/configuration cell. Include parsing, decoding, preprocessing, subprocess CPU, and inference in attempt usage. Report startup and warm-up costs separately, plus total run cost; warm steady-state timings must not conceal startup requirements. Declare persistent in-worker caches and bound them by the memory limit. Reset worker state between cells and campaigns.

An attempt timeout, malformed output, resource-limit termination, or explicit abstention is an attempted trial without a solve. Do not rerun it invisibly. A worker startup failure is a cell-level infrastructure failure; stop that cell and mark it incomplete rather than treating an unavailable solver as strong CAPTCHA protection.

## 7. Single-challenge experiment

For **each family**, generate **500 cases per configuration**:

- 14 configurations × 500 = **7,000 trials per family**.
- Two families = **14,000 trials** total.
- Each type has **1,000 trials per family**, split equally between default and variant.

Use a single in-memory store and direct library validation for this arm, with no HTTP limiter. This isolates content solvability; it is not a deployed-form protection measurement.

A trial starts with a fresh case and records generation time separately. Start the solve timer when the complete payload becomes available to the worker, then submit its sole answer to the original validator. The five-minute TTL remains unchanged. Finish and record every scheduled trial; randomize scheduling before execution, not based on observed difficulty.

Stage CPU accounting includes workers, startup/warm-up, harness, and rendering. Count test application and dedicated Redis CPU in the whole-form stage; do not include unrelated host workloads. Stage caps are **24 total CPU hours** and **48 elapsed hours**, including harness/renderer overhead. Record consumption from the start of stage setup. Hitting either cap stops the stage as incomplete. Unexecuted slots are not zero-success trials. No early stopping because a rate looks favorable or unfavorable.

## 8. Whole-form experiment

Use only `task-baseline` policies and default configurations. The trusted broker drives a local application based on the demo. Success requires the registered test action callback to execute; a successful generation or a client-visible flag is insufficient. The action only increments an isolated synthetic counter and performs no delivery or real persistence.

Run every scenario against:

1. One in-memory application instance.
2. Two application instances sharing Redis and the same test signing secret; alternate broker requests between instances.

Keep source/options identical except for the registered storage topology. Use the current 60-hit/60-second application limiter on both generation and submission, keyed by the server-observed loopback IP. In the Redis arm, both instances must use one shared RedisRateLimiter namespace, not separate process-local limiters. Cookie replacement does not change IP identity.

| Scenario | Starting types | Episodes per starting type, per backend | Maximum generations / submissions / API requests |
|---|---|---|---|
| F0 forced type | All seven | 100 | 1 / 1 / 2 |
| F1 direct picker choice | Math | 100 | 1 / 1 / 2 |
| F2 text alternative | Each of the six visual types, then math | 100 | 2 / 1 / 3 |
| F3 retry or refresh | All seven; retain starting type | 100 | 3 / 3 / 6 |
| F4 fresh-session retry | All seven; retain starting type | 100 | 3 / 3 / 6 |

These are HTTP-broker policy experiments, not browser automation or proof of visual UI correctness. F0 artificially restricts type choice to diagnose a forced route; F1/F2 measure routes available in the unrestricted demo. Requests disallowed by a scenario are refused by the broker, charged against its request cap, and recorded as solver errors.

This is **2,800 episodes per backend**, **5,600 total**. F0 and F1 remain separate: one measures a forced math route; the other records that the picker permits choosing it.

F2 generates the initial visual challenge, then requests math through the same public generation behavior used by the alternative button. F3 may refresh without submitting or retry with a new challenge, within all three caps. Its choice policy must be frozen before evaluation. F4 may use up to three independent cookie jars, but retains the same IP and request/compute budget. Other scenarios keep one jar.

Each episode has a **60-second total deadline**, beginning before its first request and including generation, solving, retries, network waits, and rate-limit delays. Each generation/submission request counts, including unsuccessful requests. No extra answer feedback, refreshes, type changes, or restarted-worker quota resets are permitted. Static UI assets are not part of this HTTP-broker arm; record any bootstrap requests separately and make none during a scored episode.

A campaign consists of the 100 sequential episodes for one backend/scenario/starting type. Reset store, limiter namespace, and cookie state once before that campaign. Keep limiter state across its episodes, use the same IP, and do not flush Redis or pause to refill quotas between episodes. Honor a `Retry-After` wait within the current episode's deadline; log the waiting time. Begin the next episode immediately after the previous one finishes. Campaign order is preregistered.

Episodes in a campaign share limiter state and are not independent Bernoulli trials. Report campaign outcomes and throughput; do not apply a binomial interval to them or claim to have simulated a distributed botnet. The separate M2 limiter/fault tests remain required.

Whole-form stage caps are **24 total CPU hours** and **24 elapsed hours**. Exhaustion makes the stage incomplete. Together, the two automated stages have a maximum budget of 48 CPU hours and 72 elapsed hours, with zero external spend. A budget-exhausted run is published as incomplete; changing caps requires a new registered plan revision.

## 9. Sanity checks and outcome accounting

Before each cell/campaign, use unscored private-oracle control cases to confirm that correct submissions are accepted and deliberately invalid submissions are rejected. Controls use separate namespaces and remain outside the solver sandbox, campaign limiter state, and solve-rate counts. If a control fails, stop and investigate the correctness/infrastructure issue.

Every planned trial/episode receives exactly one primary outcome:

| Outcome | Definition |
|---|---|
| accepted | Original validator accepts, and for whole-form testing the synthetic action executes exactly once within the deadline |
| rejected | A submitted candidate is rejected and no permitted successful retry follows |
| timeout | Solve or episode deadline expires without success |
| solver_error | Invalid output, worker resource termination, or solver exception |
| abstained | Solver deliberately submits nothing before its deadline |
| rate_limited | Whole-form episode ends without success because of observed throttling |
| expired | Validation rejects a naturally expired token |
| infrastructure_error | Generator/store/broker/control failure unrelated to solver output |
| not_run | Scheduled slot never started |

A started trial begins when generation is requested; an attempted trial has delivered its complete public payload to a solver. For HTTP episodes, started means the first request has been sent. A finalized record is any started slot with a terminal outcome. Record these counters separately.

For multiple events, retain the event sequence and use this precedence: verified accepted action/answer; infrastructure_error; solver_error; timeout; rate_limited; expired; rejected; abstained. Exception: an episode deadline reached while honoring a 429 wait is rate_limited rather than timeout. A solver CPU/wall quota breach is timeout; invalid output or memory/output-limit termination is solver_error. Not_run applies only to slots that never started. Accepted can only be assigned if all acceptance conditions hold; a response lost after a verified on-time action is retained as an accepted action with a transport diagnostic. If action execution cannot be determined, report infrastructure_error rather than guessing. A deliberate solver resource overrun is a solver error/timeout, not an infrastructure error.

Retain timeouts, solver errors, abstentions, and ordinary rejections in attempted-trial denominators. Report generation failures and other infrastructure errors explicitly. Do not omit them or silently replace them. An infrastructure-contaminated cell/campaign is incomplete for efficacy comparison until a new, versioned run is completed; its observed availability remains reportable.

Any rejected-answer acceptance or duplicate action outside the intended contract is a correctness incident: stop the affected comparison, preserve evidence, and open a separate regression task. Do not inflate solve rates with a broken scorer.

## 10. Metrics and statistical reporting

### Automated metrics

For each `(family, type, configuration)` cell report counts for all outcomes, successful solves/attempted trials, and a **two-sided 95% Wilson interval** for that proportion when trials are independent and infrastructure-complete. Wilson intervals are used as described by the [NIST statistical handbook](https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm). Validate interval code against known boundary cases before use. These are per-cell descriptive intervals, not simultaneous evidence across every comparison.

Report the per-type 50/50 average of default and variant rates as an explicitly synthetic mixture. Do not label it a default-configuration rate or attach a pooled binomial interval across heterogeneous profiles. Always retain the individual cells.

For successful attempts, report median and p95 solve time only when there are at least 20 successes; otherwise report count and individual/range summaries. Also report capped elapsed time across all attempts, timeout count, CPU, peak memory, startup/warm-up time, payload bytes, generation/validation duration, and resources per successful solve. Use nearest-rank quantiles: sort n observations and select rank ceil(p × n), with one-based ranks. If no solve succeeds, cost per success is undefined, not zero.

For each whole-form campaign report:

- Accepted actions / started episodes; counts for all other outcomes.
- First-attempt and any-permitted-attempt success separately.
- Generations, submissions, alternative selections, fresh sessions, and 429 responses.
- Total elapsed time, enforced waiting, solver resources, and actions per minute.
- Starting type and final type, so math fallback cannot be attributed to visual resistance.
- Backend topology and side-effect count, including duplicates if any.

For the reported least-cost route, rank complete campaigns with nonzero accepted actions by total solver CPU per accepted action, then API requests per accepted action, then total elapsed time per accepted action. Include unsuccessful attempts in each cost numerator and show success rate alongside cost. If no campaign succeeds, no least-cost successful route exists.

No independence-based campaign confidence interval is specified in v1. Replicated campaigns with a preregistered cluster-aware analysis belong to a future revision. Single-challenge observations are independently generated across families; do not use paired-test claims.

### Completeness

Publish the planned, started, attempted, completed, failed-infrastructure, and unrun counts. An experiment that runs fewer than its required slots cannot close M1-04 by reporting only the successful subset. A cell with 0 successes does not prove impossibility, and 100% in a small human sample does not prove universal usability.

## 11. Human study plan for M1-05

Recruit at least **10 consenting participants**; record how they were recruited and relevant access needs without claiming a representative population. Seek keyboard and assistive-technology users. If that coverage is absent, state it and leave manual-accessibility gates open.

The study application sets the registered profile server-side before each task; do not add an unrestricted options/debug endpoint to the shipped demo. Each participant receives two unscored practice tasks, then one task for each of the 14 configurations. Counterbalance type/profile ordering using a recorded schedule fixed before recruitment. Report the schedule and missing tasks. Provide optional breaks; cap the session at 60 minutes and permit withdrawal at any time.

Use synthetic form content, English instructions, an initial 100% zoom setting, and the participant's chosen supported browser/input/assistive technology. Participants may adjust zoom or use their access tools; record changes instead of prohibiting them. The math alternative is always available. For a visual starting task it requests math.default; for an already-math task it retains the assigned math profile. Record the starting configuration and final profile, and allow no other type-picker changes during a scored human task.

Each scored task allows up to three generated challenges and three submissions over **180 seconds**, including load/refresh/recovery. The success target time is **60 seconds**. Keep the original start time after a refresh or alternative switch. Observe first-attempt success, eventual completion, time to success, errors, retries, refreshes, abandonment, help requests, selected alternatives, and reported barriers.

The roadmap's proposed formative target is at least 90% of started tasks completing some supported route within 60 seconds, alongside no unresolved blocking barrier in the declared access coverage. Report this as a descriptive study target, not a population guarantee. Report original-visual success and alternative-assisted success separately. Do not count facilitator-provided answers as independent success.

At 180 seconds record the task as timed out; offer to stop or continue unscored if the participant wishes. Preserve the original timeout in primary results. A missing or inadequate access route is a finding, not a participant failure. Additional study help cannot be represented as a shipped non-CAPTCHA route.

Report per-participant outcomes and per-configuration counts. Tasks from the same person are correlated: do not treat 140 task rows from 10 people as 140 independent users or attach a pooled binomial interval to them. Explain withdrawal, unfinished sessions, and missing observations subject to consent. Do not invent participants or fill missing observations with automated agents.

This document does not recruit, contact, or record anyone. M1-05 and the M3 manual-accessibility tasks require separate actual execution.

## 12. Result records, privacy, and retention

M1-02 must implement a run manifest and event rows sufficient to reconstruct these denominators. Minimum automated fields:

- Run/protocol IDs, case or episode ID, family/version, configuration ID, source commits.
- Campaign/backend/starting and final type where applicable.
- Scheduled/started/ended timestamps, monotonic durations, outcome and validation reason.
- Generation/submission/request counts, status codes, waits, solver CPU/memory/exit state.
- Validation acceptance, synthetic action count, and infrastructure/limit diagnostics.

Use opaque experiment identifiers. Published results exclude raw live tokens, cookies, signing secrets, expected answers, solver-supplied message bodies, and participant identities. Keep a separate access-controlled synthetic oracle only when needed for audit; delete it within 30 days after the report. Publish safe manifests/hashes and aggregate results. Synthetic public-image archives may be shared after stripping token/session metadata and checking for leaked answers.

Human rows use consented pseudonyms and no unnecessary personal data. Do not record screen/audio by default. Explain collection and withdrawal before study participation; retain consented pseudonymous rows for at most 90 days after the report, unless a separately agreed policy requires earlier deletion. Public human summaries must avoid identifying individuals.

These are experiment-data rules, not a claim about the library's production privacy compliance.

## 13. Report template and allowed claims

Every report must include:

1. Run ID, date, protocol version/hash, commits, environment, solver assets, and whether it is complete.
2. Planned versus observed sample counts, cell outcomes/intervals, campaign throughput, and missing/error counts.
3. Startup, solve, generation/validation, and resource measurements with units and conditioning.
4. Human method/results if actually run; otherwise mark them not executed.
5. Whole-flow picker/alternative/retry/session findings, including the least costly permitted route.
6. Deviations, invalidated runs, known limitations, and links to reproducible inputs or safe artifacts.
7. A positioning decision or the evidence still missing before one can be made.

Allowed: “Under protocol X, solver Y succeeded in k/n cases of configuration Z on environment E within budget B.”

Not supported by these results alone: “bot-proof,” universal blocking percentages, resistance to every model, production abuse reduction, constant-time/security guarantees about cryptography, universal accessibility, or WCAG certification.

For a future protection experiment, declare a numeric effectiveness target and an application baseline before tuning or pilot rollout. M1 has **no adopted bot-blocking percentage target**. Measured easy solving can still justify a useful toolkit/demonstration label. Do not move thresholds after seeing outcomes or use correct token validation as proof of difficult solving.

## 14. Revision, stopping, and task acceptance

Stop for failed sanity controls, private-oracle exposure, sandbox escape, unexpected external traffic, participant discomfort/withdrawal, or a stage resource cap. Record the reason and affected slots. Do not suppress failed runs.

Protocol changes after evaluation starts require a new version and fresh evaluation cases for affected comparisons. Keep the old plan, solver hashes, and result/deviation records. Register a decision rather than overwriting v1 to make results appear preregistered.

M1-01 is complete when:

- This prose and its JSON agree on access, profiles, budgets, counts, outcomes, metrics, and claims.
- All 14 option sets are valid against the inspected implementation.
- Scheduling, version/asset capture, isolation, and missing-result rules are explicit.
- The checklist links this decision without marking unexecuted evaluations complete.

M1-02 must next implement and validate the harness, resource accounting, isolation probes, integrity controls, and result records. M1-03 supplies solvers. M1-04 runs automated evaluation. M1-05 runs the consented human study. M1-06 makes the positioning decision using their results.

No benchmark, human study, production rollout, new npm command, or solver implementation is created by this document.
