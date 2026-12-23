# Testing

Run commands from the repository root with a supported Node version. Build the packages before running HTTP, browser, export, or clean-install tests.

```bash
npm ci
npm run build
npm test
npm run lint
```

## Commands

| Command | Coverage and prerequisites |
|---|---|
| `npm test` | Vitest tests under `packages/`; Redis tests are skipped unless `REDIS_URL` is set |
| `npm run lint` | ESLint for library, demo, scripts, and tests |
| `npm run test:demo` | HTTP endpoints, protected action, malformed requests, session binding, and replay; the two-instance Redis case needs `REDIS_URL` |
| `npm run test:ci` | Runs library and HTTP suites with structured report validation; requires Redis and a current build; rejects skipped or missing Redis cases |
| `npm run test:ci-guards` | Tests report validation and the missing-Redis guard |
| `npm run test:redis` | Real Redis adapter and limiter tests; refuses to run without `REDIS_URL` |
| `npm run test:browser` | Playwright keyboard flows, rejection/recovery, expiration, mobile overflow, and axe checks |
| `npm run test:exports` | Pack and import public ESM/CommonJS exports; dependencies come from the checkout |
| `npm run test:packages` | Build, then run the export checks |
| `npm run test:install` | Install tarballs in a clean temporary project and verify runtime and declaration exports; requires registry access for external dependencies |
| `npm run release:check` | Lint, all Vitest tests, build, HTTP tests, export checks, clean installation, and production audit; requires Redis and registry access |

`release:check` does not run browser tests. Run those separately before preparing a release.

## Redis tests

Use a disposable local Redis database:

```bash
docker compose up -d redis
REDIS_URL=redis://127.0.0.1:16379 npm test
REDIS_URL=redis://127.0.0.1:16379 npm run test:demo
REDIS_URL=redis://127.0.0.1:16379 npm run test:redis
docker compose down
```

Tests use unique prefixes and clean up their own keys. They exercise two independent connections, concurrent consumption, shared rate limits, TTL expiration, reset, and backend failure. The HTTP suite also submits the same session-bound token concurrently to two demo instances.

## Browser tests

```bash
npx playwright install chromium
npm run test:browser
```

On Linux machines missing browser system libraries, use `npx playwright install --with-deps chromium`. Installation may require system administrator access.

Playwright starts the built demo at http://127.0.0.1:3100 with an explicit in-memory backend, even if the calling shell has `REDIS_URL` set. Real Redis is exercised by `test:ci`. Outside CI it can reuse a server already running there; stop an outdated server before testing changed code. The ordinary demo uses port 3000.

To use an existing compatible Chromium browser:

```bash
BROWSER_EXECUTABLE=/absolute/path/to/browser npm run test:browser
```

`BROWSER_NO_SANDBOX=1` adds the browser's no-sandbox flag for environments that require it. Prefer normal sandboxed execution when available. Failure traces are saved under `test-results/`.

## Manual acceptance

Check each challenge with keyboard navigation and visible focus. For range controls, use arrow keys; for grids, use Space and the native radio navigation; for grouping, use the select controls without dragging. Test both a correct answer and an incorrect one.

With a screen reader, switch from a visual challenge to **Use a text-based question**. Confirm that the new question, input label, loading status, expiry, and server rejection are understandable and that focus moves to the answer after a requested refresh. Test magnification, narrow screens, and high-contrast settings as well.

Automated checks do not establish universal accessibility. Record the operating system, browser, assistive technology, and any barriers when reporting results.

## CI

The workflow runs on pushes to `main` and `Features`, pull requests targeting `main`, and manual dispatch. Node 22, 24, and 26 jobs use Redis 7 with a job-level `REDIS_URL`.

After lint, report-guard tests, and a dependency-ordered build, `test:ci` runs the library and HTTP suites. It requires all reported tests to pass with zero skips, confirms at least the four real Redis library cases are present, and requires the two-instance Redis HTTP case. A green-looking report with skipped integration cases fails this gate.

Structured results are written to `artifacts/test-results/vitest.json` and `artifacts/test-results/http.xml` and uploaded as a per-Node-version workflow artifact even when a later step fails. Empty, missing, malformed, failed, and skipped reports fail validation. The workflow also checks packed exports, clean installation, and the production dependency audit. Chromium tests run on Node 24; browser failure traces are uploaded.

For the same integration gate locally:

```bash
npm run build
REDIS_URL=redis://127.0.0.1:16379 npm run test:ci
```

Ordinary `npm test` and `test:demo` still permit a Redis-free development run and visibly skip Redis-specific cases. CI and `release:check` use the stricter gate instead.
