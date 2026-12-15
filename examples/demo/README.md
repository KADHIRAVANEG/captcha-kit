# Protected form demo

From the repository root, run `npm ci && npm run demo` and open http://127.0.0.1:3000.

The demo includes generation, browser rendering, and a message endpoint that validates the submitted token and answer before invoking its action. The default action only acknowledges the message; it does not save or deliver it. A fresh token is required after every submission.

All seven implemented challenges are selectable. Visual modes offer a readable arithmetic alternative. Slider/rotate use arrow keys, image grids use native checkboxes/radio buttons, and grouping uses native selects.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| HOST | 127.0.0.1 | Listening interface |
| PORT | 3000 | Listening port |
| PUBLIC_ORIGIN | http://request-host | Exact allowed browser Origin; set explicitly behind a proxy |
| REDIS_URL | unset | Use shared Redis storage and rate limiting |
| SESSION_SECRET | random per process | Cookie/token binding secret; required and shared in Redis mode |

For Redis setup, see [the Redis guide](../../docs/redis.md). This demo uses the root development dependency on node-redis; applications using the Redis adapter install their own Redis client.

The endpoints require same-origin JSON requests, cap bodies at 16 KiB, rate limit by socket IP, and use signed HttpOnly SameSite cookies to bind tokens to sessions. Requests with a changed session cannot consume another session's token.

The server factory exports injection points for storage, limiter, trusted client identity, public origin, and the protected action. Tests inject an action to verify it executes exactly once after concurrent submissions. Do not expose a test-only answer endpoint in an application.

Run `npm run test:demo` after building, or `npm run test:browser` after installing Playwright Chromium.

## HTTP contract

These routes belong to the demo application; reusable packages do not install HTTP routes.

| Route | JSON request | Response |
|---|---|---|
| `POST /api/challenges` | `{ "type": "text" }` | Generated payload with token, expiry, type, and client data |
| `POST /api/messages` | `{ "type": "text", "token": "...", "answer": "...", "message": "Hello" }` | `{ "valid": true, "message": "..." }` after verification and the action |

Both POST routes require `Content-Type: application/json`, a matching `Origin`, and the session cookie returned by the server. Supported type names and answer structures are in the [API reference](../../docs/api.md). Messages must contain non-whitespace content and be at most 2000 characters.

| Status | Meaning |
|---|---|
| 200 | Challenge generated or message accepted |
| 400 | Invalid JSON, unsupported type, or invalid message |
| 403 | Missing or mismatched Origin |
| 404 | Unknown route or unsupported method |
| 413 | JSON body exceeds 16 KiB |
| 415 | Content type is not application/json |
| 422 | Token or answer validation failed; request a new challenge |
| 429 | Caller exceeded the shared generation/submission rate limit; retry after the advertised delay |
| 503 | Storage, rendering, or protected action unavailable |

Validation failures include `valid: false` and a machine-readable `reason`; other errors include a readable `message`. A 503 after token submission may mean that the token was already consumed. Obtain a new challenge rather than resending the old token.

Session cookies last 30 minutes. Keep one hostname consistent when generating and submitting: switching between localhost and 127.0.0.1 changes the browser's cookie scope. When `PUBLIC_ORIGIN` is set, the browser's scheme, hostname, and port must match it exactly.

## Troubleshooting

- **Port 3000 is occupied:** use `PORT=3001 npm run demo:start` and open http://127.0.0.1:3001.
- **Built modules are missing or outdated:** run `npm run build`, then restart the server.
- **Redis startup fails:** confirm the endpoint is reachable and set `SESSION_SECRET`; after restoring Redis, restart the demo.
- **Origin rejected behind a proxy:** set `PUBLIC_ORIGIN` to the public browser origin and use that URL consistently.
- **Text is missing in a minimal container:** install fontconfig and a monospace font. Image modules use native sharp rendering and system fonts.
- **Challenge expired or answer rejected:** choose New challenge. Preserve the user's message while obtaining another token.

Press Ctrl+C to stop the server. If you started Redis with Compose, `docker compose down` stops that local service.

For keyboard, screen-reader, and mobile checks, see [testing](../../docs/testing.md). For adapting the accepted action, see [application integration](../../docs/integration.md).
