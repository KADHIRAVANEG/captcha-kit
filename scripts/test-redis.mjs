import { spawnSync } from "node:child_process";
if (!process.env.REDIS_URL) throw new Error("Set REDIS_URL to a disposable Redis 6.2+ database, e.g. redis://127.0.0.1:6379");
const result = spawnSync("npm", ["test", "--", "packages/redis/src/redis.test.ts"], { stdio: "inherit", env: process.env });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
