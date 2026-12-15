import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

export function packAll(directory) {
  const packages = [];
  for (const name of readdirSync(resolve("packages")).sort()) {
    const cwd = resolve("packages", name);
    const metadata = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8"));
    if (metadata.private) continue;
    const result = JSON.parse(execFileSync("npm", [
      "pack", "--json", "--ignore-scripts", "--cache", join(directory, "cache"),
      "--pack-destination", directory,
    ], { cwd, encoding: "utf8" }));
    const packed = Array.isArray(result) ? result[0] : result[metadata.name];
    if (!packed) throw new Error("npm pack did not produce " + metadata.name);
    for (const required of ["dist/index.js", "dist/index.cjs", "dist/index.d.ts", "dist/index.d.cts", "README.md", "LICENSE"]) {
      if (!packed.files.some(file => file.path === required)) throw new Error(metadata.name + " missing " + required);
    }
    if (metadata.dependencies?.["@captcha-kit/core"] === "*") throw new Error("Unbounded core dependency in " + metadata.name);
    packages.push({ name, metadata, tarball: join(directory, packed.filename) });
  }
  return packages;
}
export const challenges = {
  math: "MathChallenge", text: "TextChallenge", slider: "SliderChallenge",
  rotate: "RotateChallenge", "image-select": "ImageSelectChallenge",
  "odd-one-out": "OddOneOutChallenge", "drag-drop": "DragDropChallenge",
};
