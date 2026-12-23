import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { packAll, challenges } from "./pack.mjs";

const require = createRequire(import.meta.url);
const directory = mkdtempSync(join(tmpdir(), "captcha-kit-packs-"));
symlinkSync(resolve("node_modules"), join(directory, "node_modules"), "dir");
for (const { name, metadata, tarball } of packAll(directory)) {
  const extracted = join(directory, name);
  mkdirSync(extracted);
  execFileSync("tar", ["-xzf", tarball, "-C", extracted]);
  const entry = metadata.exports["."];
  const esm = await import(pathToFileURL(join(extracted, "package", entry.import.default)).href);
  const cjs = require(join(extracted, "package", entry.require.default));
  for (const exported of [esm, cjs]) {
    if (!challenges[name]) continue;
    const { MemoryChallengeStore } = await import("../packages/core/dist/index.js");
    const store = new MemoryChallengeStore();
    try {
      const payload = await new exported[challenges[name]](store).generate();
      if (!payload.token || !payload.clientData) throw new Error(name + " failed generation");
    } finally { store.dispose(); }
  }
}
console.log("Packed contents and ESM/CommonJS generation passed for all public packages.");
