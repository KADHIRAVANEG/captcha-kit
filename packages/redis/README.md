# @captcha-kit/redis

Redis 6.2+ atomic challenge storage and shared sliding-window rate limiting for captcha-kit 0.2.0 (unreleased). Supports Node.js 22.12+, 24.x, and 26.x.

## Usage

Install a Redis driver in the application; the adapter owns no connection and depends only on core.

```js
import { createClient } from "redis";
import { RedisChallengeStore, RedisRateLimiter } from "@captcha-kit/redis";

const client = createClient({
  url: process.env.REDIS_URL,
  disableOfflineQueue: true,
  socket: { reconnectStrategy: false },
});
client.on("error", error => console.error("Redis unavailable", error));
await client.connect();

const commands = { sendCommand: args => client.sendCommand(args) };
const store = new RedisChallengeStore(commands, "my-app:challenge:");
const limiter = new RedisRateLimiter(commands, 20, 60_000, "my-app:limit:");

// Pass store to a challenge constructor.
// In generation and validation handlers: await limiter.check(clientKey).
// On shutdown: await client.quit();
```

Use consistent prefixes across instances and distinct prefixes across environments. `RedisRateLimiter.check(key)` returns a promise of a boolean, and `reset(key)` clears that identity. Storage uses GETDEL and physical TTLs. The limiter performs an atomic sliding-window check using Redis server time.

Redis errors reject operations. Fail the request when the backend is unavailable; do not bypass verification. Bind tokens to the appropriate session/account/action in the application.

See [the Redis guide](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/redis.md) for connection behavior, demo setup, proxy identity, and integration tests. [API documentation](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/api.md) describes the storage contract. [Upgrade notes](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/releases.md) explain the atomic `consume()` requirement.

MIT. See [LICENSE](./LICENSE).
