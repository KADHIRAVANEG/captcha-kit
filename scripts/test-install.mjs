import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packAll, challenges } from "./pack.mjs";

const directory = mkdtempSync(join(tmpdir(), "captcha-kit-install-"));
const packages = packAll(directory);
writeFileSync(join(directory, "package.json"), JSON.stringify({
  private: true, type: "module",
  dependencies: Object.fromEntries(packages.map(({ metadata, tarball }) => [metadata.name, "file:" + tarball])),
}));
execFileSync("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund", "--cache", join(directory, "cache")], {
  cwd: directory, stdio: "inherit", timeout: 180000,
});
const program = `
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { MemoryChallengeStore } from "@captcha-kit/core";
import { RedisChallengeStore, RedisRateLimiter } from "@captcha-kit/redis";
import { mountCaptcha } from "@captcha-kit/browser";
const require = createRequire(import.meta.url);
assert.equal(typeof mountCaptcha, "function");
assert.equal(typeof RedisChallengeStore, "function");
assert.equal(typeof RedisRateLimiter, "function");
assert.ok(require.resolve("@captcha-kit/browser/styles.css"));
for (const [name, className] of Object.entries(${JSON.stringify(challenges)})) {
  for (const mod of [await import("@captcha-kit/" + name), require("@captcha-kit/" + name)]) {
    const store = new MemoryChallengeStore();
    try {
      const challenge = new mod[className](store);
      const payload = await challenge.generate();
      assert.equal(payload.type, name);
      const expected = (await store.get(payload.token)).answer;
      const answer = name === "slider" ? { x: expected.x } :
        name === "rotate" ? { rotationDeg: expected.requiredCorrection } :
        name === "image-select" ? { indices: expected } :
        name === "odd-one-out" ? { index: expected } :
        name === "drag-drop" ? { placements: expected } : expected;
      assert.deepEqual(await challenge.validate(payload.token, answer), { valid: true });
      assert.equal((await challenge.validate(payload.token, answer)).valid, false);
    } finally { store.dispose(); }
  }
}
console.log("Clean installation: all ESM/CommonJS challenges generate, validate, and reject replay.");
`;
writeFileSync(join(directory, "consumer.mjs"), program);
execFileSync(process.execPath, [join(directory, "consumer.mjs")], { cwd: directory, stdio: "inherit" });
const typeProgram = `
import { MemoryChallengeStore } from "@captcha-kit/core";
import { TextChallenge } from "@captcha-kit/text";
import { RedisChallengeStore } from "@captcha-kit/redis";
import { mountCaptcha } from "@captcha-kit/browser";
const text = new TextChallenge(new MemoryChallengeStore());
void text.validate("token", "answer");
const redis = new RedisChallengeStore({sendCommand: async (_args: string[]) => null});
void redis.consume("token");
void mountCaptcha;
`;
for (const suffix of ["mts", "cts"]) {
  const file = join(directory, "types." + suffix);
  writeFileSync(file, typeProgram);
  const require = createRequire(import.meta.url);
  execFileSync(process.execPath, [require.resolve("typescript/bin/tsc"), file,
    "--noEmit", "--strict", "--skipLibCheck", "--target", "ES2022", "--module", "NodeNext", "--moduleResolution", "NodeNext",
    "--typeRoots", join(directory, "node_modules/@types"),
  ], { cwd: directory, stdio: "inherit" });
}
console.log("Installed declarations compile for both ESM and CommonJS consumers.");
