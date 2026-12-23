import assert from "node:assert/strict";
import { resolve } from "node:path";
import { auditRun } from "./lib/audit.mjs";
assert.equal(process.argv.length, 3, "Usage: node benchmarks/audit.mjs RUN_DIRECTORY");
console.log(JSON.stringify(auditRun(resolve(process.argv[2])), null, 2));
