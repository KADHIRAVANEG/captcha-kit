import { test } from "node:test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createDemoServer } from "../examples/demo/server.mjs";

async function fixture(t, options = {}) {
  const server = createDemoServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = "http://127.0.0.1:" + server.address().port;
  function client() {
    let cookie = "";
    return async (path, body, overrides = {}) => {
      const response = await fetch(origin + path, {
        method: "POST",
        headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json", ...overrides },
        body: typeof body === "string" ? body : JSON.stringify(body),
      });
      if (response.headers.get("set-cookie")) cookie = response.headers.get("set-cookie").split(";")[0];
      return { status: response.status, body: await response.json() };
    };
  }
  return { client, origin };
}
function solve(payload) {
  const [, a, op, b] = payload.clientData.question.match(/^(\d+) ([+*-]) (\d+)$/);
  return op === "+" ? Number(a) + Number(b) : op === "-" ? Number(a) - Number(b) : Number(a) * Number(b);
}

test("accepts a valid answer once and invokes the action once", async t => {
  const accepted = [];
  const { client } = await fixture(t, { onMessage: async value => accepted.push(value) });
  const post = client();
  const challenge = (await post("/api/challenges", { type: "math" })).body;
  const submission = { type: "math", token: challenge.token, answer: solve(challenge), message: "Hello" };
  const results = await Promise.all([post("/api/messages", submission), post("/api/messages", submission)]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 422]);
  assert.equal(accepted.length, 1);
  assert.equal(accepted[0].message, "Hello");
});

test("rejects other sessions without consuming the owner's token", async t => {
  const { client } = await fixture(t);
  const owner = client(), other = client();
  const challenge = (await owner("/api/challenges", { type: "math" })).body;
  const body = { type: "math", token: challenge.token, answer: solve(challenge), message: "Hello" };
  assert.equal((await other("/api/messages", body)).status, 422);
  assert.equal((await owner("/api/messages", body)).status, 200);
});

test("rejects malformed, wrong, and cross-origin requests without performing the action", async t => {
  let actions = 0;
  const { client } = await fixture(t, { onMessage: async () => actions++ });
  const post = client();
  assert.equal((await post("/api/challenges", { type: "math" }, { Origin: "https://example.org" })).status, 403);
  assert.equal((await post("/api/challenges", "{")).status, 400);
  assert.equal((await post("/api/challenges", { type: "__proto__" })).status, 400);
  assert.equal((await post("/api/challenges", { type: "math" }, { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await post("/api/messages", { type: "math", message: "x".repeat(17000) })).status, 413);
  for (const answer of [null, {}, 99999999]) {
    const challenge = (await post("/api/challenges", { type: "math" })).body;
    assert.equal((await post("/api/messages", { type: "math", token: challenge.token, answer, message: "Hello" })).status, 422);
  }
  assert.equal(actions, 0);
});

test("applies shared rate limits and fails closed when storage is unavailable", async t => {
  const limited = await fixture(t, { limiter: { check: async () => false } });
  assert.equal((await limited.client()("/api/challenges", { type: "math" })).status, 429);
  const broken = await fixture(t, { store: { set: async () => { throw new Error("unavailable"); } } });
  assert.equal((await broken.client()("/api/challenges", { type: "math" })).status, 503);
});

test("serves every implemented challenge without private answer fields", async t => {
  const { client, origin } = await fixture(t);
  const post = client();
  for (const type of ["math", "text", "rotate", "slider", "odd-one-out", "image-select", "drag-drop"]) {
    const response = await post("/api/challenges", { type });
    assert.equal(response.status, 200);
    assert.equal(response.body.type, type);
    assert.equal("answer" in response.body.clientData, false);
    assert.equal("initialRotation" in response.body.clientData, false);
  }
  const page = await fetch(origin);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-security-policy"), /frame-ancestors 'none'/);
});

test("two Redis-backed demo instances share session-bound tokens", { skip: !process.env.REDIS_URL }, async t => {
  const { createClient } = await import("redis");
  const { RedisChallengeStore, RedisRateLimiter } = await import("@captcha-kit/redis");
  const clients = [createClient({ url: process.env.REDIS_URL }), createClient({ url: process.env.REDIS_URL })];
  await Promise.all(clients.map(client => client.connect()));
  const prefix = "captcha-kit:demo-test:" + randomUUID() + ":";
  t.after(async () => {
    const keys = await clients[0].keys(prefix + "*");
    if (keys.length) await clients[0].del(keys);
    await Promise.all(clients.map(client => client.quit()));
  });
  let actions = 0;
  const instances = [];
  for (const client of clients) {
    const commands = { sendCommand: args => client.sendCommand(args) };
    instances.push(await fixture(t, {
      sessionSecret: "test-only-shared-secret",
      store: new RedisChallengeStore(commands, prefix + "challenges:"),
      limiter: new RedisRateLimiter(commands, 20, 60000, prefix + "limits:"),
      onMessage: async () => actions++,
    }));
  }
  const response = await fetch(instances[0].origin + "/api/challenges", {
    method: "POST", headers: { Origin: instances[0].origin, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "math" }),
  });
  const payload = await response.json();
  const cookie = response.headers.get("set-cookie").split(";")[0];
  const submit = instance => fetch(instance.origin + "/api/messages", {
    method: "POST", headers: { Origin: instance.origin, Cookie: cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "math", token: payload.token, answer: solve(payload), message: "Shared token" }),
  });
  const results = await Promise.all(instances.map(submit));
  assert.deepEqual(results.map(result => result.status).sort(), [200, 422]);
  assert.equal(actions, 1);
});
