# M1-04 automated results

Status: **partial**. The random family completed its 7,000 registered single-challenge cases. The task-baseline family and its whole-form campaigns are still running. M1-04 cannot close until that run finishes and its journal passes the artifact audit. The consented human study is a separate M1-05 task.

- [Random-family report](./m1-04-random.md) and [machine summary](./m1-04-random-summary.json)
- Source commit for the completed run: `d442c5c1a5ce8ee0e0f1c3057a949c5fb47e13eb`; protocol hash: `e9160ec97cd9251462c5da55ea3016aa440ea364ead0299a4c42083ded669cf3`.
- Registered run ID: `df2a4190-00ab-419b-8ed9-7805d51279f0`. Manifest hash: `4ddc0990788102644c02128076f76ea382c6666edd59055049e493b90c5ec7a8`; event journal hash: `cc0bb168eb0a7abca2802a2af1dd6861faf8bebe392bcbbf1b949ad40c0ecdd0`.
- `node benchmarks/audit.mjs /home/kadhir/.codex/worktrees/m1-04/captcha-kit/artifacts/benchmarks/m1-04-random` passed locally against the retained run directory. The event journal and manifest are kept in that local ignored artifact directory rather than copied into this summary.

The random result is a content-blind guess baseline. Its per-configuration rates and Wilson intervals are in the report. Do not pool the 14 different configurations into a single protection rate or infer production abuse reduction.
