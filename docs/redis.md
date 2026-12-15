# Shared Redis storage and rate limiting

Use Redis 6.2 or newer. The adapter uses atomic [GETDEL](https://redis.io/docs/latest/commands/getdel/) for one-use tokens and a single-key [Lua script](https://redis.io/docs/latest/commands/eval/) for a sliding-window limiter. The limiter uses Redis server time, so application clock differences do not split rate limits.

The adapter has no Redis driver dependency or connection lifecycle. Pass a connected client through the small command interface:

```js
import { createClient } from "redis";
import { RedisChallengeStore, RedisRateLimiter } from "@captcha-kit/redis";
import { TextChallenge } from "@captcha-kit/text";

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
const challenge = new TextChallenge(store);

async function generateFor(clientKey) {
  if (!await limiter.check(clientKey)) return { status: 429 };
  return { status: 200, payload: await challenge.generate() };
}

async function validateFor(clientKey, token, answer) {
  if (!await limiter.check(clientKey)) {
    return { valid: false, reason: "rate_limited" };
  }
  return challenge.validate(token, answer);
}

// Use generateFor/validateFor inside your server endpoints. Only invoke the
// protected action after validateFor returns valid: true.
// On application shutdown: await client.quit();
```

Pass a server-derived IP/session/account key as `clientKey`. The example returns values for your route handler to translate into HTTP responses. Catch Redis failures at that handler and return service unavailable. Prefixes must be identical across application instances and distinct between environments. Identity keys are hashed before storage. Expired challenges have physical Redis TTLs; an already expired or consumed token returns `invalid_token`.

Redis failures reject operations. Do not catch an outage and silently allow verification or rate-limited actions. Configure connection timeouts, authentication, TLS, ACLs, eviction policy, and persistence for your deployment. If Redis loses state or evicts a token, users must request a new challenge. This adapter targets a normal Redis endpoint; a cluster-aware client wrapper must route `EVAL` by its declared key.

## Run the demo with Redis

```bash
docker compose up -d redis
npm ci
npm run build
REDIS_URL=redis://127.0.0.1:16379 SESSION_SECRET="replace-this-with-a-random-secret" npm run demo:start
```

Replace the sample signing secret before using Redis mode. Generate one with `node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'`, and set the same `SESSION_SECRET` on every demo instance. The demo binds tokens to signed session cookies. With a reverse proxy, set `PUBLIC_ORIGIN=https://your-host.example` so origin checks and Secure cookies match your public URL.

The demo deliberately ignores `X-Forwarded-For`. Its default limiter groups requests by socket IP. A production integration behind a proxy must derive client identity only from a configured trusted proxy; `createDemoServer` accepts a `clientKey(req)` injection for that purpose.

## Integration tests

```bash
REDIS_URL=redis://127.0.0.1:16379 npm run test:redis
```

Tests use unique key prefixes, two independent client connections, concurrent validation and limiter requests, TTL expiry, reset, and an unavailable backend. They delete only their own keys.
