# M1-01 protocol review

Date: 2026-12-22. Owner: KADHIRAVANEG (maintainer). Specification and technical validation: Codex.

## Decision

[Protocol 1.0.0](./protocol.md) and [its machine-readable plan](./plan.v1.json) specify the baseline experiment before solver tuning. They implement the toolkit-first scope and fix access, budgets, configurations, samples, outcomes, metrics, permitted claims, stopping, and revision rules.

The protocol is ready for M1-02 harness implementation. This records specification completion, not independent human review, benchmark results, participant consent, or protection/accessibility certification.

## Source and plan identity

- Reviewed source commit: `72fc94a865240ea87d20f383337ca47383d47d93`.
- Protocol ID/version: `captcha-kit-m1-v1` / `1.0.0`.
- Plan SHA-256: `e9160ec97cd9251462c5da55ea3016aa440ea364ead0299a4c42083ded669cf3`.
- Validation runtime: Node v26.14.0. This was an option-compatibility smoke check, not the future Node 24 reference evaluation.

Future experiment manifests must identify their exact source/solver commits, environment, and plan hash before held-out generation. Changing the experiment after execution starts requires a recorded protocol revision.

## Observed validation

- `npm run build` completed for all workspaces, including declaration generation.
- Generated one fresh, unscored fixture for each of the **14 explicit configuration sets** using the rebuilt challenge modules.
- Each fixture returned the requested type, an unexpired token, and a serialized payload within the specified 8 MiB input cap. Fixtures were deleted and stores disposed; no solver received inputs or ran.
- Recomputed sampling totals from the JSON: 14 configurations × 500 cases × 2 families = **14,000 planned trials**.
- Recomputed flow totals: 28 scenario/starting-type combinations × 100 episodes = **2,800 per backend**, or **5,600 planned episodes** across two backends.
- Documentation checks validate links, task states, JSON syntax, plan identity, and the declared sections and numeric budgets.

The 14 fixtures are not counted toward M1-04. No solve-rate or timing conclusions were derived from them. Full regression/CI suites were not rerun for this documentation-only change.

## Requirement mapping

| M1-01 requirement | Fixed in protocol |
|---|---|
| Attacker access and isolation | Sections 2–3: public inputs, private scorer state, broker, and isolation probes |
| Retry/request/compute budgets | Sections 6–8 and plan resource/scenario fields |
| Challenge configuration and hardware | Sections 4–5, explicit option sets and pre-run environment registration |
| Sample sizes | Sections 7–8 and 11: automated slots, campaigns, and a later consented study |
| Confidence and denominator reporting | Sections 9–10: outcome accounting, per-cell Wilson intervals, and no inappropriate pooling |
| Allowed claims | Sections 1 and 13: conditional results only; no adopted blocking-percentage claim |
| Versioning and stop rules | Sections 4 and 14, plan identity and stage caps |

## Remaining work

M1-02 must implement and test actual isolation, manifest/result schemas, quotas, controls, and report generation. M1-03 supplies solver implementations; M1-04 and M1-05 execute automated and human studies. No participant has been recruited and no experiment has been executed. M1-06's positioning decision remains open.

VERDICT: PASS
