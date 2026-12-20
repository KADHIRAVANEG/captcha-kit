import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { verifyVitest, verifyJunit, redisHttpCase } from "../scripts/check-test-report.mjs";

function libraryReport() {
  const assertionResults = Array.from({ length: 4 }, (_, i) => ({
    fullName: "Redis integration (real server) case " + i, status: "passed",
  }));
  return {
    success: true, numTotalTests: 4, numPassedTests: 4, numFailedTests: 0,
    numPendingTests: 0, numTodoTests: 0, numFailedTestSuites: 0, numPendingTestSuites: 0,
    testResults: [{ assertionResults }],
  };
}
const httpReport = (body = '<testcase name="' + redisHttpCase + '"></testcase>') =>
  '<testsuites><testsuite tests="1" skipped="0" failures="0" errors="0">' + body + '</testsuite></testsuites>';

test("accepts passing reports with the required real Redis cases", () => {
  assert.equal(verifyVitest(libraryReport()).realRedisCases, 4);
  assert.equal(verifyJunit(httpReport()).redisHttpCase, true);
});

test("rejects green-looking Vitest runs with skipped or missing Redis cases", () => {
  const skipped = libraryReport();
  skipped.numPendingTests = 1;
  assert.throws(() => verifyVitest(skipped), /numPendingTests/);
  const missing = libraryReport();
  missing.testResults[0].assertionResults.forEach(result => { result.fullName = "other case"; });
  assert.throws(() => verifyVitest(missing), /Redis integration/);
});

test("rejects hidden failed assertions, empty reports, and inconsistent totals", () => {
  const failed = libraryReport();
  failed.testResults[0].assertionResults[0].status = "failed";
  assert.throws(() => verifyVitest(failed), /Non-passing/);
  assert.throws(() => verifyVitest({ ...libraryReport(), numTotalTests: 0 }), /No library/);
  assert.throws(() => verifyVitest({ ...libraryReport(), numTotalTests: 5, numPassedTests: 5 }), /Incomplete/);
});

test("rejects skipped, failed, missing, and empty HTTP cases", () => {
  for (const tag of ["skipped", "failure", "error"]) {
    assert.throws(() => verifyJunit(httpReport('<testcase name="' + redisHttpCase + '"><' + tag + '/></testcase>')), /Skipped, failed/);
  }
  assert.throws(() => verifyJunit(httpReport('<testcase name="other"/>')), /two-instance/);
  assert.throws(() => verifyJunit(httpReport("")), /No HTTP/);
  assert.throws(() => verifyJunit(httpReport().replace('skipped="0"', 'skipped="1"')), /skipped must/);
});

test("refuses an integration run when REDIS_URL is absent", () => {
  const env = { ...process.env };
  delete env.REDIS_URL;
  const result = spawnSync(process.execPath, ["scripts/ci-integration.mjs"], { env, encoding: "utf8" });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /REDIS_URL is required/);
});
