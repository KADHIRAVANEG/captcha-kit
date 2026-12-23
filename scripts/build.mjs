import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// Build internal dependencies first, including on a checkout with no dist files.
const packages = new Map(readdirSync("packages").map(directory => {
  const metadata = JSON.parse(readFileSync(resolve("packages", directory, "package.json"), "utf8"));
  return [metadata.name, metadata];
}));
const visiting = new Set(), built = new Set();
function build(name) {
  if (built.has(name)) return;
  if (visiting.has(name)) throw new Error("Workspace dependency cycle: " + name);
  visiting.add(name);
  const metadata = packages.get(name);
  for (const dependency of Object.keys(metadata.dependencies ?? {})) {
    if (packages.has(dependency)) build(dependency);
  }
  if (metadata.scripts?.build) execFileSync("npm", ["run", "build", "--workspace", name], { stdio: "inherit" });
  visiting.delete(name);
  built.add(name);
}
for (const name of packages.keys()) build(name);
