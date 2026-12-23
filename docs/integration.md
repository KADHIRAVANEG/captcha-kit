# Integrate a protected action

The [demo server](../examples/demo/server.mjs) and [browser entry point](../examples/demo/public/app.js) form a complete example. The server exports `createDemoServer(options)` so the same flow can be exercised with an application-owned action.

## Request flow

1. The browser requests a challenge from the application's generation endpoint.
2. The server rate limits the caller, generates the challenge, and stores its answer privately.
3. The browser renders the returned payload and collects an answer.
4. The browser sends the token, challenge type, answer, and protected form fields together.
5. The server validates the form fields, checks the rate limit, and consumes the challenge atomically.
6. Only successful verification allows the protected action to run.

Keep verification and the action in the same server request. A client-visible `verified: true` field is not proof for a later action. Token consumption prevents reuse of that token; it does not make an external action transactional or idempotent. Use your application's transaction or idempotency rules where the action requires them.

## Adapt the demo

Run this file from the repository root after `npm run build`:

```js
import { createDemoServer } from "./examples/demo/server.mjs";

const server = createDemoServer({
  publicOrigin: "http://127.0.0.1:3000",
  onMessage: async ({ message, sessionId }) => {
    // Replace with your application-owned persistence or delivery operation.
    console.log("Accepted message:", { message, sessionId });
  },
});
server.listen(3000, "127.0.0.1");
```

This example uses the default process-local store and limiter. The demo's success response still describes its default no-storage behavior; update that response when adapting the example into an application that persists or delivers messages.

| Factory option | Purpose |
|---|---|
| `store` | A `ChallengeStore`; defaults to `MemoryChallengeStore` |
| `limiter` | Object with `check(identity)` returning a boolean or promise; default is 60 requests per 60 seconds per socket IP |
| `sessionSecret` | Shared signing secret; defaults to a random per-process value |
| `publicOrigin` | Exact allowed browser origin, including scheme and port |
| `clientKey(req)` | Server-trusted caller identity for rate limiting |
| `onMessage({ message, sessionId })` | Async protected action invoked after successful validation |

The factory does not read environment variables or connect Redis itself. The executable startup path in `server.mjs` reads the [demo environment variables](../examples/demo/README.md) and constructs its Redis dependencies when configured.

## Storage and identity

Use the [Redis adapter](./redis.md) and the same signing secret across instances. Keep prefixes consistent within an environment and distinct across environments. The demo namespaces stored tokens by signed session ID so a different session cannot consume another user's token.

The reusable challenge classes do not impose session binding. For account-specific actions, also verify the caller's authentication and authorization before invoking the protected action.

Rate limiting needs a trusted identity. The demo uses the socket IP and ignores forwarded headers. Behind a reverse proxy, supply `clientKey(req)` using your server's trusted-proxy configuration; do not trust arbitrary `X-Forwarded-For` values.

## Browser integration

See [browser controls](./browser.md). Enable both the selected challenge type and `math` on the server so the widget's text-based alternative works. After sending a token, invalidate the widget and require a new challenge on retry. Keep entered form data intact after verification or network errors.

Match the widget's field names to the server's [answer formats](./api.md). Validate form data on the server even when the browser marks a field required.

## Rollout checks

Before connecting a real action, exercise successful validation, an incorrect answer, a replay, expiration, refresh, and an unavailable backend. Test across two application instances if deployment uses shared storage.

Automated keyboard and axe checks cover the implemented controls. Manual screen-reader testing and testing with representative users remain necessary; see the [manual test guide](./testing.md). Simple arithmetic and generated shapes can be solved by software. Measure your application's abuse behavior before treating these challenges as an effective barrier.
