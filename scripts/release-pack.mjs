import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, basename } from "node:path";
import { packAll } from "./pack.mjs";
const directory = resolve("artifacts/release");
mkdirSync(directory, { recursive: true });
const packages = packAll(directory);
const manifest = packages.map(({ metadata, tarball }) => ({
  name: metadata.name, version: metadata.version, file: basename(tarball),
  sha256: createHash("sha256").update(readFileSync(tarball)).digest("hex"),
}));
writeFileSync(resolve(directory, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log("Prepared " + packages.length + " unpublished tarballs in " + directory);
