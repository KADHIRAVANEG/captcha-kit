import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "redis";
import { RedisChallengeStore, RedisRateLimiter } from "@captcha-kit/redis";
import { docker, containerMeter } from "./platform.mjs";
import { applicationContext } from "./broker.mjs";
export const REDIS_IMAGE = "redis@sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe";
export class RedisService {
  constructor() { this.clients = []; this.last = { cpuSeconds: 0, peakBytes: 0 }; }
  sample() { if (this.meter && this.id) this.last = this.meter.sample(); return this.last; }
  async start() {
    const image = JSON.parse(docker(["image", "inspect", REDIS_IMAGE]))[0];
    this.image = image.Id;
    try {
      this.id = docker(["run", "--detach", "--name", "captcha-bench-redis-" + randomUUID(),
        "--publish", "127.0.0.1::6379", "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges",
        "--pids-limit=64", "--memory=128m", "--memory-swap=128m", "--cpus=1", "--user=999:999",
        "--tmpfs", "/data:rw,noexec,nosuid,size=16m", "--log-driver=none", this.image,
        "redis-server", "--save", "", "--appendonly", "no"]);
      this.meter = containerMeter(this.id);
      const info = JSON.parse(docker(["inspect", this.id]))[0];
      const [published] = info.NetworkSettings.Ports["6379/tcp"];
      assert.equal(published.HostIp, "127.0.0.1");
      this.url = "redis://127.0.0.1:" + published.HostPort;
      for (let i = 0; i < 2; i++) {
        const client = createClient({ url: this.url, disableOfflineQueue: true,
          socket: { connectTimeout: 5000, reconnectStrategy: false } });
        client.on("error", () => {});
        await client.connect();
        this.clients.push(client);
      }
      return this;
    } catch (error) { await this.close(); throw error; }
  }
  async campaign(limiter = { max_hits: 60, window_ms: 60000 }, onSet = null) {
    const prefix = "captcha-kit:benchmark:" + randomUUID() + ":";
    const adapters = this.clients.map(client => ({ sendCommand: args => client.sendCommand(args) }));
    const context = await applicationContext({
      stores: adapters.map(client => {
        const store = new RedisChallengeStore(client, prefix + "state:");
        return { set: async (token, data) => { onSet?.(data); await store.set(token, data); },
          get: token => store.get(token), consume: token => store.consume(token), delete: token => store.delete(token) };
      }),
      limiters: adapters.map(client => new RedisRateLimiter(client, limiter.max_hits, limiter.window_ms, prefix + "limit:")),
    });
    const close = context.close;
    context.close = async () => {
      await close();
      const keys = await this.clients[0].keys(prefix + "*");
      if (keys.length) await this.clients[0].del(keys);
    };
    return context;
  }
  async close() {
    for (const client of this.clients) if (client.isOpen) await client.quit();
    this.clients = [];
    this.sample();
    if (this.id) { docker(["rm", "--force", this.id]); this.id = null; }
  }
}
