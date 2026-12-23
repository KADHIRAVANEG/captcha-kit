import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { verifyVitest, verifyJunit } from "./check-test-report.mjs";

if (!process.env.REDIS_URL) throw new Error("REDIS_URL is required: CI/release checks must not skip real Redis tests.");
const directory = "artifacts/test-results";
mkdirSync(directory, { recursive: true });
const library = directory + "/vitest.json";
const http = directory + "/http.xml";
// Only remove these generated reports so stale successes cannot satisfy a run.
for (const path of [library, http]) rmSync(path, { force: true });
execFileSync("npm", ["test", "--", "--reporter=json", "--outputFile=" + library], { stdio: "inherit" });
console.log("Library evidence:", verifyVitest(JSON.parse(readFileSync(library, "utf8"))));
execFileSync(process.execPath, ["--test", "--test-reporter=junit", "--test-reporter-destination=" + http, "tests/demo.test.mjs"], { stdio: "inherit" });
console.log("HTTP evidence:", verifyJunit(readFileSync(http, "utf8")));
