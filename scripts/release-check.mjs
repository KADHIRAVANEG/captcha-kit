import { execFileSync } from "node:child_process";
if (!process.env.REDIS_URL) throw new Error("Set REDIS_URL to run all release checks, including real Redis integration.");
for (const args of [
  ["run", "lint"], ["run", "test:ci-guards"], ["run", "build"], ["run", "test:ci"],
  ["run", "test:exports"],
  ["run", "test:install"], ["audit", "--omit=dev", "--audit-level=high"],
]) execFileSync("npm", args, { stdio: "inherit", env: process.env });
