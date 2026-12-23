# captcha-kit

A modular, self-hosted CAPTCHA toolkit for Node.js. Seven server-side challenge modules, browser controls, and a Redis adapter are implemented. The project is in early development; 0.2.0 is prepared locally and has not been published.

## Demo video

Click the preview to watch the real, captioned demonstration.

<p align="center">
  <a href="docs/media/captcha-kit-demo.mp4">
    <img src="docs/media/captcha-kit-demo.gif" alt="CAPTCHA protected form video preview" width="920">
  </a>
</p>

## Documentation

- [Project roadmap and completion gates](./roadmap.md)
- [Actionable TODO checklist](./toso.md)
- [Evaluation protocol](./docs/evaluation/protocol.md)
- [Local evaluation harness and smoke test](./docs/evaluation/harness.md)
- [Frozen baseline solvers](./benchmarks/solvers/README.md)
- [Run the registered evaluation](./docs/evaluation/running.md)
- [Documentation index](./docs/README.md)
- [Challenge API and answer formats](./docs/api.md)
- [Integrate a protected action](./docs/integration.md)
- [Browser controls and accessibility](./docs/browser.md)
- [Redis storage and rate limiting](./docs/redis.md)
- [Testing](./docs/testing.md)
- [Release preparation and upgrades](./docs/releases.md)

## Packages

| Package | Challenge |
|---|---|
| `@captcha-kit/math` | Simple arithmetic |
| `@captcha-kit/text` | Distorted text rendered as PNG |
| `@captcha-kit/image-select` | Select matching shapes |
| `@captcha-kit/slider` | Align a puzzle piece |
| `@captcha-kit/rotate` | Rotate an image upright |
| `@captcha-kit/odd-one-out` | Select the different shape or color |
| `@captcha-kit/drag-drop` | Group shapes into categories |
| `@captcha-kit/core` | Storage contract, in-memory store, rate limiter, and shared types |
| `@captcha-kit/redis` | Shared atomic storage and rate limiting |
| `@captcha-kit/browser` | Framework-independent browser controls |

Behavioral challenges are planned; their workspace is private. The browser package provides keyboard controls for all seven implemented types and a text-based math alternative. See [browser accessibility and limitations](./docs/browser.md).

These challenges have not been benchmarked for bot resistance. Arithmetic and simple generated shapes can be solved programmatically; do not rely on this toolkit as your only abuse control.

## Try the demo

Requires Node.js 22.12+, 24.x, or 26.x.

```bash
npm ci
npm run demo
```

Open http://127.0.0.1:3000. Try any challenge, switch to a text-based question, and submit the protected form. The demo checks answers server-side and accepts messages only after verification. It does not save or deliver messages.

See [the demo guide](./examples/demo/README.md) for Redis mode and proxy configuration.

## Local setup

```bash
npm ci
npm run build
npm test
npm run lint
npm run test:exports
```

The build script builds internal workspace dependencies first. `test:exports` checks the existing build; `test:packages` rebuilds before checking. See the [testing guide](./docs/testing.md) for Redis, HTTP, browser, and isolated-install checks.

The repository uses scoped workspace packages. The example below runs in a workspace after building. When publishing these packages, install the matching scoped packages; there is no implemented `captcha-kit` umbrella package or `Captcha` facade.

Image modules depend on `sharp` for server-side PNG rendering. Math and core do not require it.

## Server-side example

```js
import { MemoryChallengeStore, RateLimiter } from "@captcha-kit/core";
import { MathChallenge } from "@captcha-kit/math";

// Create once per server process, not once per request.
const store = new MemoryChallengeStore();
const limiter = new RateLimiter(20, 60_000);
const challenge = new MathChallenge(store);

// In your generation endpoint:
// Derive clientKey from a trusted session or correctly configured proxy/IP layer.
async function generateChallenge(clientKey) {
  if (!limiter.check(clientKey)) throw new Error("Rate limited");
  return challenge.generate();
}

// In your protected action endpoint:
async function validateChallenge(clientKey, token, response) {
  if (!limiter.check(clientKey)) return { valid: false, reason: "rate_limited" };
  // response must be a JSON number for MathChallenge.
  const result = await challenge.validate(token, response);
  if (!result.valid) return result;
  // Perform the protected action here, after successful validation.
  return result;
}

// On server shutdown:
function shutdown() {
  store.dispose();
  limiter.dispose();
}
```

Send only the generated payload to the browser. Keep the store and expected answers on the server. Validation consumes a token on the first submission, including incorrect or malformed answers; a retry requires a new challenge.

The in-memory store and limiter are intended for development or a single process. Multi-instance deployments can use [the Redis adapter and shared limiter](./docs/redis.md). Rate limiting is explicitly applied by the integrating application, not automatically by each challenge.

## Custom storage adapters

Implement `ChallengeStore` with `set`, `get`, `delete`, and **atomic `consume`**. The new `consume(token)` method must retrieve and delete an entry as one operation, returning it to at most one caller. Use Redis `GETDEL` or a database transaction/`DELETE … RETURNING`; a separate read followed by delete permits concurrent replay.

Adapters should apply physical TTL cleanup. Validators also check the stored logical deadline; an entry is expired at `Date.now() >= expiresAt`. An adapter that already removed an expired entry returns `invalid_token` instead of `expired`.

This is a storage API change: existing adapters must add `consume` before upgrading. See [0.2.0 upgrade and release instructions](./docs/releases.md).

## Configuration

Generation options are checked at runtime. TTL must be an integer from 1 ms to 24 hours. Image dimensions, item counts, text lengths, and tolerances have finite bounds; invalid options throw `RangeError` before rendering. See the [API reference](./docs/api.md) for defaults, bounds, payload fields, and answer shapes.

Submitted answers are checked at runtime. Invalid shapes return `incorrect_answer` without throwing. Invalid or already consumed tokens return `invalid_token`.

## Contributing and security

See [Contributing.md](./Contributing.md) and [SECURITY.md](./SECURITY.md).
Report vulnerabilities privately using the process in the security policy.

MIT © KADHIRAVANEG. See [License.md](./License.md).
