# Release preparation

The next coordinated release is **0.2.0**. Public packages use the same version and exact internal dependency versions. The behavioral workspace remains private.

## Supported runtimes

Node.js 22.12+, 24.x, and 26.x are supported. CI runs build, tests, Redis integration, HTTP tests, and clean package installation on all three major versions. Browser tests are configured on Node 24 with Chromium; see [testing](./testing.md) for the exact CI and local coverage. Image rendering in minimal Linux containers needs system fonts (for example, fontconfig and a monospace font for text challenges). The browser package targets modern browsers with native AbortController and CSS `:has()` support.

The runtime policy follows the maintained Node lines listed by the [Node.js release schedule](https://nodejs.org/en/about/previous-releases). Node 20 is excluded from this release.

## Release contents

Ten public packages share version 0.2.0: core, seven challenge modules, browser, and redis. Each tarball includes its ESM and CommonJS builds, matching TypeScript declarations, README, and license; browser also includes its stylesheet. Behavioral is excluded.

The [changelog](../CHANGELOG.md) records the release scope. Generated tarballs and `manifest.json` are ignored build artifacts, so run the packaging command to recreate them in another checkout. Regenerate them after changing package documentation or code; earlier tarballs retain the contents they were built with.

## Checks and artifacts

```bash
npm ci
docker compose up -d redis
REDIS_URL=redis://127.0.0.1:16379 npm run release:check
npx playwright install chromium
npm run test:browser
npm run release:pack
```

`release:check` refuses to run without `REDIS_URL`, so Redis integration cannot be accidentally skipped. It runs lint, report-validator tests, a dependency-ordered build, the strict library/HTTP integration gate, packed-export tests, a clean install in a temporary project, and a production dependency audit. Structured integration reports must show zero skipped cases and include the real Redis library and two-instance HTTP tests.

The clean install uses only local tarballs for toolkit packages, with their declared external dependencies resolved by npm. It does not link the repository's node_modules. It verifies ESM and CommonJS imports, challenge generation/validation/replay rejection, browser CSS exports, and TypeScript declarations for both module systems.

`release:pack` produces npm tarballs and a SHA-256 manifest under `artifacts/release`. It does not publish packages, create tags, or push changes. Review the changelog and inspect tarball contents with `tar -tzf artifacts/release/captcha-kit-core-0.2.0.tgz`.

Publishing is a separate maintainer action after checks pass and scope ownership is confirmed. Publish core first, then dependent packages, from the reviewed tarballs using npm provenance where available. Do not publish the private monorepo root or behavioral workspace.

## Upgrade from 0.1.x

1. Custom `ChallengeStore` implementations must add atomic `consume(token)`. A separate get/delete sequence is unsafe under concurrent requests.
2. Rotate payloads no longer expose `initialRotation`. Render the already-rotated PNG and submit the user's correction angle.
3. Expiration now rejects at the exact deadline, not one millisecond afterward.
4. Invalid generation configuration throws `RangeError`. Malformed answers consume a token and return `incorrect_answer`.
5. Use the scoped packages (`@captcha-kit/core`, `@captcha-kit/text`, etc.). There is no umbrella `Captcha` facade.
6. Match internal package versions. The release includes matching ESM/CommonJS declaration exports and an explicit native `sharp` dependency in image modules.
