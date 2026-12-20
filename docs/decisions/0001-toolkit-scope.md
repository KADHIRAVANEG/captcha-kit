# Decision 0001: complete a toolkit before claiming bot protection

- Task: M0-01.
- Date: 2026-12-20.
- Status: adopted for the next implementation phase under the maintainer's instruction to execute the roadmap.
- Source baseline reviewed: `dcade01` on `Features`.
- Accountable maintainer: KADHIRAVANEG, the repository owner and current Git author.
- Implementation and evidence preparation: Codex, acting on the maintainer's instructions.
- Independent human reviewer: not yet assigned. This decision records an engineering consistency review, not an independent security audit or human sign-off.

## Decision

Finish captcha-kit as a modular, self-hosted Node.js challenge toolkit for developers integrating low-stakes forms or building custom challenge experiments. Keep server/browser/storage behavior predictable and documented. Measure human usability and automated solvability before making claims about abuse reduction.

The stable toolkit contract and effective bot protection are separate acceptance questions. Existing arithmetic and generated-shape challenges remain experimental friction or demonstrations until evaluation supports a stronger label.

This follows the existing [roadmap](../../roadmap.md), accepted for execution by the maintainer on 2026-12-20. No registry release, production deployment, or merge is authorized merely by adopting this scope.

## Intended users and first integration

- Node.js application developers who want to self-host and control challenge storage.
- Developers implementing custom challenge types against a common interface.
- Learners evaluating verification, accessible alternatives, and distributed one-use state.

The first pilot should be a low-stakes feedback/contact form with reversible side effects. A real application owner, consent, observation window, and rollout/rollback plan are still required in M4; no real pilot or participant is invented here.

## Supported scope

| Area | Current target | Acceptance evidence still required |
|---|---|---|
| Server runtimes | Node 22.12+, 24.x, and 26.x, as declared by package engines | Fresh build/test/install evidence for supported matrix |
| Server modules | Seven existing types | Correctness, automated-solvability, and human-usability reports |
| Browser | Framework-independent widget; currently automated Chromium coverage | Declared browser matrix and manual assistive-technology results in M3 |
| Storage | In-memory for a single process; Redis 6.2+ for shared state | Fault/recovery and capacity limits in M2 |
| Redis client | Application-owned command interface; node-redis example | Documented connection and timeout assumptions |
| Packaging | Ten public 0.2.0 candidate workspaces with ESM/CJS/types | Reviewed publication and registry-consumer verification |
| Documentation | API, integration, browser, Redis, testing, and release guides | Kept consistent with tested behavior |

Node engine ranges are a package policy, not a claim that every OS, CPU, browser, or native sharp build is supported. Minimal Linux image deployments need suitable fonts. Browser imports are SSR-safe; mounting needs a DOM.

## Explicit non-goals before 1.0

Do not add behavioral fingerprinting, additional challenge families, audio generation, paid hosting, billing, dashboards, framework wrappers, mobile SDKs, or model training to the required release scope. Behavioral stays private.

Do not advertise universal accessibility, WCAG certification, or strong bot resistance from the current automated checks. Math is a readable alternative with weak bot resistance; a complete service may require another access route.

## Responsibility boundaries

The library generates challenges and validates stored answers. The application owns caller/action binding, authentication/authorization, rate-limit identities, protected-side-effect idempotency, Redis connections, and operational policy.

Codex can implement and test changes. The maintainer controls scope changes, external releases, and merging. Independent reviewers, pilot owners, and usability-study participants are unassigned until real people accept those roles. M1 human-study and M3 manual-accessibility tasks cannot be closed using synthetic participants.

## Acceptance and review

The consistency review checked this decision against package engines, the public/private workspace inventory, the current CI/browser tests, and the roadmap's required/non-required scope. The decision intentionally leaves unmeasured effectiveness and access claims open.

M0-01 is complete once this decision is linked from the checklist and the documented scope agrees with those source declarations. Later phases close their own evidence gates; this decision does not waive them.

Changing audience, adding required modules, or making stronger protection/accessibility promises requires another dated decision with supporting evidence.
