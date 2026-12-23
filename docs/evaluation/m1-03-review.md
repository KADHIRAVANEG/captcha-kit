# M1-03 baseline solver review

Status: two frozen local solver families cover all seven implemented challenge types. The full M1-04 evaluation has not run.

The [bundle registry](../../benchmarks/solvers/README.md) gives version and content hashes. The `random` family uses the protocol's fixed seed and candidate distributions. The `task-baseline` family parses arithmetic, recognizes text with committed glyph templates, classifies public PNG shapes and colors, detects slider transparency, and estimates the rotation arrow direction. Both expose `solve` for single challenges and a fixed `step` policy for F0–F4. The F2 policy requests the public math alternative; F3 refreshes after a rejection; F4 uses one jar within its allowed maximum. The worker receives public payloads and broker history only.

Local development checks after implementation:

- `npm run test:bench`: 24 passed, 0 skipped, including both real Docker solver bundles and all 14 profiles.
- A fresh one-episode F2 slider-to-math smoke with `task-v1` completed the protected action once and recorded one acceptance. This is a route check, not an effectiveness estimate.
- A fresh `random` math smoke produced a recorded rejection without infrastructure error.

Template calibration used a few fresh development cases. Those observations were not retained as a trial set and are not protocol evaluation results. In particular, rotation and distorted-text recognition are imperfect. M1-04 must freeze these exact bundle hashes, register its full schedule before generating evaluation cases, run the specified sample counts, and publish all failures and uncertainty. Changing a solver after examining evaluation outcomes requires a new version and new cases.
