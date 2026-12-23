# @captcha-kit/core

Server-side contracts, cryptographic tokens, in-memory storage, and rate limiting for captcha-kit 0.2.0 (unreleased). Supports Node.js 22.12+, 24.x, and 26.x.

## Usage

```js
import { MemoryChallengeStore, RateLimiter } from "@captcha-kit/core";

const store = new MemoryChallengeStore();
const limiter = new RateLimiter(20, 60_000);

function allowed(clientKey) {
  return limiter.check(clientKey);
}

// Pass store to a challenge constructor. Call allowed() in both generation
// and protected-action handlers before invoking the challenge.
// On shutdown:
function shutdown() {
  store.dispose();
  limiter.dispose();
}
```

The store and limiter are process-local. Their cleanup timers do not keep Node running, and `dispose()` stops those timers explicitly. `RateLimiter.reset(key)` clears an identity's history. The library does not automatically derive identity or apply a limiter.

## Storage contract

Implement `set`, `get`, `delete`, and atomic `consume`. At most one concurrent `consume(token)` caller may receive the state. A separate get followed by delete does not satisfy the contract.

Stored state contains `type`, `answer`, `expiresAt`, and `attempts`. Expiry is a Unix millisecond timestamp. Validators reject at `Date.now() >= expiresAt` even if cleanup has not removed the state. Existing tokens are consumed on their first submission, including wrong answers.

Never send stored answers to a client. Core storage does not bind tokens to sessions/accounts or make a protected action transactional. Those are application responsibilities.

See [the API reference](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/api.md), [application integration](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/integration.md), and [Redis storage](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/redis.md). Custom 0.1.x adapters must add `consume()` before upgrading; see [release notes](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/releases.md).

MIT. See [LICENSE](./LICENSE).
