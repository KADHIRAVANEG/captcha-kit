import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const redisHttpCase = "two Redis-backed demo instances share session-bound tokens";

export function verifyVitest(report) {
  assert.equal(report.success, true, "Vitest did not succeed");
  assert.ok(Number.isInteger(report.numTotalTests) && report.numTotalTests > 0, "No library tests ran");
  assert.equal(report.numPassedTests, report.numTotalTests, "Some library tests did not pass");
  for (const key of ["numFailedTests", "numPendingTests", "numTodoTests", "numFailedTestSuites", "numPendingTestSuites"]) {
    assert.equal(report[key], 0, key + " must be zero");
  }
  assert.ok(Array.isArray(report.testResults), "Missing Vitest test results");
  const assertions = report.testResults.flatMap(result => result.assertionResults ?? []);
  assert.equal(assertions.length, report.numTotalTests, "Incomplete library assertion report");
  assert.ok(assertions.every(result => result.status === "passed"), "Non-passing library assertion");
  const redisCases = assertions.filter(result => result.fullName?.startsWith("Redis integration (real server) "));
  assert.ok(redisCases.length >= 4, "Required real Redis integration cases are missing");
  return { passed: assertions.length, skipped: 0, realRedisCases: redisCases.length };
}

export function verifyJunit(xml) {
  assert.match(xml, /<testsuites?\b/, "Missing JUnit test suite");
  assert.doesNotMatch(xml, /<(?:skipped|failure|error)\b/, "Skipped, failed, or errored HTTP test");
  const cases = [...xml.matchAll(/<testcase\b[^>]*\bname="([^"]*)"[^>]*(?:\/>|>[\s\S]*?<\/testcase>)/g)];
  assert.ok(cases.length > 0, "No HTTP test cases ran");
  assert.ok(cases.some(match => match[1] === redisHttpCase), "Required two-instance Redis HTTP case is missing");
  for (const match of xml.matchAll(/<(?:testsuite|testsuites)\b([^>]*)>/g)) {
    for (const field of ["skipped", "failures", "errors"]) {
      const value = match[1].match(new RegExp('\\b' + field + '="([^"]*)"'));
      if (value) assert.equal(Number(value[1]), 0, field + " must be zero");
    }
  }
  return { passed: cases.length, skipped: 0, redisHttpCase: true };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , format, path] = process.argv;
  assert.ok(path && ["vitest", "junit"].includes(format), "Usage: node scripts/check-test-report.mjs <vitest|junit> <path>");
  const text = readFileSync(path, "utf8");
  console.log(JSON.stringify(format === "vitest" ? verifyVitest(JSON.parse(text)) : verifyJunit(text)));
}
