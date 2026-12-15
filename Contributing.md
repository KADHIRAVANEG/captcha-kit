# Contributing to captcha-kit

Use Node.js 22.12+, 24.x, or 26.x. Clone your fork, create a branch, and install the locked dependencies:

```bash
git clone https://github.com/YOUR-USERNAME/captcha-kit.git
cd captcha-kit
git switch -c feature/your-change
npm ci
npm run build
npm test
npm run lint
```

Run `npm run demo` to rebuild and start the playground at http://127.0.0.1:3000. Use `npm run demo:start` when the built output is already current.

## Repository layout

| Path | Purpose |
|---|---|
| `packages/core/` | Challenge contracts, tokens, in-memory storage, and rate limiting |
| `packages/math/`, `text/`, `image-select/`, `slider/`, `rotate/`, `odd-one-out/`, `drag-drop/` | Seven server-side challenge modules |
| `packages/browser/` | Framework-independent browser widget and stylesheet |
| `packages/redis/` | Shared challenge storage and rate limiting |
| `packages/behavioral/` | Private placeholder; not a working challenge |
| `examples/demo/` | Node HTTP server and browser protected form |
| `tests/` | HTTP and Playwright integration tests |
| `scripts/` | Dependency-ordered build, packaging, installation, and release checks |
| `docs/` | API, integration, accessibility, Redis, testing, and release guides |

There is no separate `frontend/` directory. Browser behavior belongs in `packages/browser/`.

## Choosing checks

Run `npm test`, `npm run lint`, and `npm run build` for library changes. Add the relevant checks from the [testing guide](./docs/testing.md):

- Storage or rate limiting: real Redis tests with `REDIS_URL`.
- Demo endpoints: `npm run test:demo`.
- Browser controls: install Playwright Chromium, then `npm run test:browser`.
- Package metadata or exports: `npm run test:packages` and `npm run test:install`.
- Coordinated releases: follow the [release guide](./docs/releases.md).

Tests must cover behavior and failure cases. In particular, test concurrent replay, malformed answers, expiry, and backend failures when changing validation. Check keyboard operation, focus, and the text-based alternative when changing controls.

## Adding a challenge

1. Create a workspace in `packages/` with TypeScript sources, package metadata, and a build script.
2. Implement the shared `Challenge<TAnswer>` interface: `generate()` and `validate()`. Keep answers server-side.
3. Validate generation options before allocation or rendering. Consume stored tokens atomically through `ChallengeStore.consume()` and reject at the expiry deadline.
4. Add tests for correct and incorrect answers, malformed input, expiry, unknown tokens, and concurrent replay.
5. Add browser controls in `packages/browser/`, including native keyboard interactions and access to the text-based alternative.
6. Register the challenge in the demo and update its endpoint and browser tests.
7. Update the [API reference](./docs/api.md), package README, root package table, and any release notes.
8. Follow the coordinated version and internal dependency rules in the release guide. Include the new workspace in `tsconfig.json` and extend packaging/install checks when needed.

Builds follow internal workspace dependencies automatically. New runtime imports must appear in that package's dependencies; do not rely on root dependency hoisting.

## Conventions and pull requests

Use TypeScript for library code and follow the existing ESLint configuration. `npm run lint:fix` applies supported lint fixes; Prettier is available separately for formatting. Avoid unrelated formatting changes.

Use clear commit messages such as `fix(core): consume tokens atomically` or `docs(api): clarify slider coordinates`. Keep pull requests focused, describe the resulting behavior, and state which checks ran. Update docs and [CHANGELOG.md](./CHANGELOG.md) for user-visible changes.

Use the [pull request template](./.github/PULL_REQUEST_TEMPLATE.md). Report ordinary bugs through the [bug template](./.github/ISSUE_TEMPLATE/bug_report.md); report vulnerabilities privately using [SECURITY.md](./SECURITY.md).

Be respectful and constructive when reviewing or discussing changes. Questions can go to the repository's [discussions](https://github.com/KADHIRAVANEG/captcha-kit/discussions) or [issues](https://github.com/KADHIRAVANEG/captcha-kit/issues).
