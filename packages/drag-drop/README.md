# @captcha-kit/drag-drop

Server-side drag-drop challenge generation and single-use validation. Part of captcha-kit 0.2.0, currently unreleased.

## Usage

Use this workspace after building the repository, or install its reviewed local tarball with matching core 0.2.0. Supported server runtimes are Node.js 22.12+, 24.x, and 26.x.

Image generation uses sharp and system fonts; install fontconfig and suitable fonts in minimal containers.

```js
import { MemoryChallengeStore } from "@captcha-kit/core";
import { DragDropChallenge } from "@captcha-kit/drag-drop";

const store = new MemoryChallengeStore();
const challenge = new DragDropChallenge(store, { ttlMs: 120_000 });
const payload = await challenge.generate();
// Send only payload to the client.
// In your protected endpoint:
// const result = await challenge.validate(token, submittedAnswer);
// Perform the action only when result.valid is true.
// On shutdown: store.dispose();
```

## Answer format

An object such as `{ "placements": { "0": 1, "1": 0 } }`. Include every item, mapping its zero-based index to a zero-based zone index.

A token is consumed on its first existing-token submission, including an incorrect or malformed answer. Request a new challenge for a retry. Backend errors reject validation and must not authorize an action.

See the [API reference](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/api.md) for payload fields, generation defaults, bounds, and result reasons. Custom stores must implement atomic `consume()`; use [Redis](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/redis.md) for shared storage across instances.

## Integration

Apply rate limits to generation and validation and bind tokens to the appropriate session or action. The [protected-form demo](https://github.com/KADHIRAVANEG/captcha-kit/tree/main/examples/demo) shows the full request flow. [Browser controls](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/browser.md) provide keyboard interaction and a text-based alternative.

Simple challenges can be solved by software. Use additional abuse controls and measure effectiveness for your application.

See [upgrade notes](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/releases.md) and the [security policy](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/SECURITY.md).

MIT. See [LICENSE](./LICENSE).
