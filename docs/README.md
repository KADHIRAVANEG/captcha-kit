# Documentation

Start with the [local demo](../examples/demo/README.md) to run all seven challenges in a protected form.

| Guide | What it covers |
|---|---|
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
