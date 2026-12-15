import { createServer } from "node:http";
import { randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { MemoryChallengeStore, RateLimiter } from "@captcha-kit/core";
import { MathChallenge } from "@captcha-kit/math";
import { TextChallenge } from "@captcha-kit/text";
import { SliderChallenge } from "@captcha-kit/slider";
import { RotateChallenge } from "@captcha-kit/rotate";
import { ImageSelectChallenge } from "@captcha-kit/image-select";
import { OddOneOutChallenge } from "@captcha-kit/odd-one-out";
import { DragDropChallenge } from "@captcha-kit/drag-drop";

const types = {
  math: MathChallenge, text: TextChallenge, slider: SliderChallenge,
  rotate: RotateChallenge, "image-select": ImageSelectChallenge,
  "odd-one-out": OddOneOutChallenge, "drag-drop": DragDropChallenge,
};
const assets = {
  "/": ["./public/index.html", "text/html; charset=utf-8"],
  "/app.js": ["./public/app.js", "text/javascript; charset=utf-8"],
  "/styles.css": ["./public/styles.css", "text/css; charset=utf-8"],
  "/widget.js": ["../../packages/browser/dist/index.js", "text/javascript; charset=utf-8"],
  "/widget.css": ["../../packages/browser/dist/styles.css", "text/css; charset=utf-8"],
};
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}
function readJson(req) {
  if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json") {
    throw new HttpError(415, "Send application/json.");
  }
  return new Promise((resolve, reject) => {
    let size = 0, overflow = false;
    const chunks = [];
    req.on("data", chunk => {
      size += chunk.length;
      if (size > 16384) {
        overflow = true;
        chunks.length = 0;
        reject(new HttpError(413, "Request is too large."));
      } else if (!overflow) chunks.push(chunk);
    });
    req.on("error", reject);
    req.on("end", () => {
      if (overflow) return;
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("object required");
        resolve(body);
      } catch { reject(new HttpError(400, "Send a valid JSON object.")); }
    });
  });
}

/**
 * Injection points support testing and a real application-owned action.
 * The default action only acknowledges a message; it does not deliver email.
 */
export function createDemoServer({
  store = new MemoryChallengeStore(),
  limiter = new RateLimiter(60, 60_000),
  sessionSecret = randomBytes(32).toString("hex"),
  publicOrigin,
  onMessage = async () => {},
  clientKey = req => req.socket.remoteAddress ?? "unknown",
} = {}) {
  function sign(value) { return createHmac("sha256", sessionSecret).update(value).digest("hex"); }
  function session(req, res, secure) {
    const cookie = req.headers.cookie?.split(";").map(value => value.trim()).find(value => value.startsWith("ck_session="))?.slice(11);
    if (cookie && /^[a-f0-9]{48}\.[0-9]{13}\.[a-f0-9]{64}$/.test(cookie)) {
      const [id, timestamp, signature] = cookie.split(".");
      const age = Date.now() - Number(timestamp);
      if (age >= 0 && age < 1800000 && timingSafeEqual(Buffer.from(signature), Buffer.from(sign(id + "." + timestamp)))) return id;
    }
    const id = randomBytes(24).toString("hex"), timestamp = Date.now();
    res.setHeader("Set-Cookie", "ck_session=" + id + "." + timestamp + "." + sign(id + "." + timestamp) +
      "; HttpOnly; SameSite=Strict; Path=/; Max-Age=1800" + (secure ? "; Secure" : ""));
    return id;
  }
  function scopedStore(identity) {
    const key = token => sign(identity + ":" + token);
    return {
      set: (token, value) => store.set(key(token), value),
      get: token => store.get(key(token)),
      consume: token => store.consume(key(token)),
      delete: token => store.delete(key(token)),
    };
  }

  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    try {
      const origin = publicOrigin ?? "http://" + req.headers.host;
      const path = new URL(req.url, origin).pathname;
      if (req.method === "GET" && Object.hasOwn(assets, path)) {
        const [file, mime] = assets[path];
        session(req, res, origin.startsWith("https:"));
        const data = await readFile(new URL(file, import.meta.url));
        res.writeHead(200, { "Content-Type": mime });
        res.end(data);
        return;
      }
      if (req.method !== "POST" || !["/api/challenges", "/api/messages"].includes(path)) {
        json(res, 404, { message: "Not found." });
        return;
      }
      // Browser-only demo endpoints: require an explicit matching Origin.
      if (req.headers.origin !== origin) throw new HttpError(403, "Request origin is not allowed.");
      if (!await limiter.check(clientKey(req))) {
        res.setHeader("Retry-After", "60");
        throw new HttpError(429, "Too many requests. Wait a minute and try again.");
      }
      const id = session(req, res, origin.startsWith("https:"));
      const body = await readJson(req);
      if (typeof body.type !== "string" || !Object.hasOwn(types, body.type)) throw new HttpError(400, "Choose a supported challenge.");
      const challenge = new types[body.type](scopedStore(id));
      if (path === "/api/challenges") {
        json(res, 200, await challenge.generate());
        return;
      }
      if (typeof body.message !== "string" || body.message.trim().length < 1 || body.message.length > 2000) {
        throw new HttpError(400, "Enter a message between 1 and 2000 characters.");
      }
      const result = await challenge.validate(body.token, body.answer);
      if (!result.valid) {
        json(res, 422, { ...result, message: "Verification failed. Get a new challenge and try again." });
        return;
      }
      // The protected action occurs only after validation in this same request.
      await onMessage({ message: body.message.trim(), sessionId: id });
      json(res, 200, { valid: true, message: "Message accepted. This demo does not send or store it." });
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 503;
      if (!res.headersSent) json(res, status, {
        message: error instanceof HttpError ? error.message : "Service unavailable. Try again shortly.",
      });
      else res.end();
    }
  });
  server.requestTimeout = 10000;
  server.headersTimeout = 10000;
  server.on("close", () => { store.dispose?.(); limiter.dispose?.(); });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let store, limiter, redis;
  if (process.env.REDIS_URL) {
    if (!process.env.SESSION_SECRET) throw new Error("Set SESSION_SECRET to the same secret on every Redis-backed instance.");
    const { createClient } = await import("redis");
    const { RedisChallengeStore, RedisRateLimiter } = await import("@captcha-kit/redis");
    redis = createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true, socket: { reconnectStrategy: false } });
    redis.on("error", () => console.error("Redis connection unavailable"));
    await redis.connect();
    const commands = { sendCommand: args => redis.sendCommand(args) };
    store = new RedisChallengeStore(commands);
    limiter = new RedisRateLimiter(commands, 60, 60_000);
  }
  const server = createDemoServer({ store, limiter, sessionSecret: process.env.SESSION_SECRET, publicOrigin: process.env.PUBLIC_ORIGIN });
  const port = Number(process.env.PORT ?? 3000);
  server.listen(port, process.env.HOST ?? "127.0.0.1", () => console.log("CAPTCHA demo: http://127.0.0.1:" + server.address().port));
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close(async () => {
    if (redis?.isOpen) await redis.quit();
  }));
}
