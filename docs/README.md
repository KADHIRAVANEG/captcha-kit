# Documentation

Start with the [local demo](../examples/demo/README.md) to run all seven challenges in a protected form.

| Guide | What it covers |
|---|---|
| [Evaluation protocol](./evaluation/protocol.md) | Fixed M1 experiments, budgets, profiles, counts, statistics, human-study plan, and permitted claims |
| [M1-01 protocol review](./evaluation/m1-01-review.md) | Plan hash, configuration validation, sample totals, and remaining implementation work |
| [Evaluation harness](./evaluation/harness.md) | M1-02 Docker requirements, smoke commands, solver contract, isolation, and result records |
| [M1-02 harness review](./evaluation/m1-02-review.md) | Local smoke and automated test evidence, remaining evaluation work |
| [M1-03 solver review](./evaluation/m1-03-review.md) | Frozen random and task baselines for all seven challenge types |
| [Run M1-04 evaluation](./evaluation/running.md) | Clean-checkout commands, registered counts, recovery, and reporting limits |
| [M1-04 results](./evaluation/results/README.md) | Partial random-family report; task-baseline run still active |
| [Network-aware protocol proposal](./evaluation/network-layer-proposal.md) | Draft next protocol for measuring complete application and network effects separately from M1 |
| [M0 baseline evidence](./evidence/m0-baseline.md) | Tested commit, green CI, strict Redis coverage, clean checkout, and limitations |
| [Scope decision](./decisions/0001-toolkit-scope.md) | Toolkit-first scope, supported boundaries, responsibilities, and non-goals |
| [Roadmap](../roadmap.md) | Product scope, milestones, evidence, and 1.0 completion gates |
| [TODO checklist](../toso.md) | Prioritized tasks and acceptance criteria |
| [Challenge API](./api.md) | Generation, payloads, answer formats, options, storage, and validation results |
| [Application integration](./integration.md) | Connecting verification to a real protected action |
| [Browser controls](./browser.md) | Mounting the widget, lifecycle, keyboard behavior, and accessibility limitations |
| [Redis](./redis.md) | Shared storage, rate limiting, connection ownership, and deployment configuration |
| [Demo](../examples/demo/README.md) | Startup, environment variables, HTTP endpoints, and troubleshooting |
| [Testing](./testing.md) | Test commands, prerequisites, CI coverage, and manual checks |
| [Releases and upgrades](./releases.md) | Runtime support, 0.2.0 migration, release checks, and local artifacts |

The current source targets 0.2.0. Release artifacts are prepared locally; registry publication is a separate maintainer step. Use the repository workspaces or reviewed local tarballs until a release is published.

For contributions, see [Contributing.md](../Contributing.md). Report security issues using [SECURITY.md](../SECURITY.md).
