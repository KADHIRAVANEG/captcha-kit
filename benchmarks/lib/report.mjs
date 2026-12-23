import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { outcomes } from "./records.mjs";
import { wilson, quantile } from "./statistics.mjs";

const number = value => Number.isFinite(value) ? value.toFixed(3) : "undefined";
const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);
const counts = rows => Object.fromEntries(outcomes.map(outcome => [outcome, rows.filter(row => row.outcome === outcome).length]));
export function writeEvaluationReport(directory, manifest, summary) {
  const events = readFileSync(join(directory, "events.ndjson"), "utf8").trim().split("\n").map(line => JSON.parse(line));
  const controls = JSON.parse(readFileSync(join(directory, "controls.json"), "utf8"));
  const results = new Map(events.filter(event => event.event === "result").map(event => [event.caseId, event]));
  const groups = new Map();
  for (const slot of manifest.schedule) {
    if (!groups.has(slot.group)) groups.set(slot.group, []);
    groups.get(slot.group).push(results.get(slot.id));
  }
  const lines = ["# M1-04 automated evaluation", "", `Run: ${summary.runId}; protocol: ${manifest.protocolId} ${manifest.protocolVersion} (${manifest.protocolHash}).`,
    `Source: ${manifest.sourceCommit}; dirty: ${manifest.sourceDirty}. Solver: ${manifest.solverFamily} ${manifest.solverVersion}.`,
    `Host: ${manifest.hostPlatform}; Node ${manifest.hostNode}; CPU ${manifest.cpuModel}; RAM ${manifest.memoryBytes} bytes.`,
    `Worker image: ${manifest.image}; Redis image: ${manifest.redisImage}; schedule seed: ${manifest.seed}.`,
    `Complete: ${summary.protocolComplete}. Planned ${summary.planned}; started ${summary.started}; attempted ${summary.attempted}; finalized ${summary.finalized}; infrastructure ${summary.counts.infrastructure_error}; unrun ${summary.counts.not_run}.`,
    `Stage CPU ${number(summary.stageCpuSeconds)} seconds; stage wall ${number(summary.stageWallSeconds)} seconds.`, "",
    `Worker startup: ${number(controls.filter(entry => entry.startup).reduce((n, entry) => n + entry.startup.wallSeconds, 0))} elapsed seconds across ${controls.filter(entry => entry.startup).length} cells/campaigns.`,
    `Worker warm-up: ${number(controls.filter(entry => entry.warmup).reduce((n, entry) => n + entry.warmup.wallSeconds, 0))} elapsed seconds across ${controls.filter(entry => entry.warmup).reduce((n, entry) => n + entry.warmup.cases, 0)} cases.`, "",
    "## Single challenge cells", "",
    "Wilson intervals are shown only for complete independent cells. Rates include all attempted terminal outcomes except infrastructure errors; incomplete cells have no efficacy estimate.", ""];
  const cells = [];
  for (const [name, rows] of groups) if (name.startsWith("single:")) {
    const attempts = rows.filter(row => row.attempted), accepted = attempts.filter(row => row.outcome === "accepted");
    const complete = rows.length === 500 && rows.every(row => row.started && row.attempted && row.outcome !== "infrastructure_error" && row.metrics.metricsComplete);
    const interval = complete ? wilson(accepted.length, attempts.length) : null;
    const rate = complete ? accepted.length / attempts.length : null;
    const successTimes = accepted.map(row => row.metrics.wallSeconds);
    cells.push({ name, type: name.split(":")[1].split(".")[0], rate, complete });
    lines.push(`### ${name}`, "", `Counts: ${JSON.stringify(counts(rows))}. Attempted ${attempts.length}/500; accepted ${accepted.length}.`,
      complete ? `Success ${number(100 * rate)}%; 95% Wilson ${number(100 * interval.lower)}–${number(100 * interval.upper)}%.` : "Incomplete cell; no efficacy rate or interval.",
      `Solve time on accepted cases: ${successTimes.length >= 20 ? `median ${number(quantile(successTimes, 0.5))} s; p95 ${number(quantile(successTimes, 0.95))} s` : `${successTimes.length} successes; quantiles suppressed`}.`,
      `All attempts: elapsed ${number(sum(attempts, "elapsedSeconds"))} s; worker CPU ${number(attempts.reduce((n, row) => n + row.metrics.cpuSeconds, 0))} s; peak worker memory ${Math.max(0, ...attempts.map(row => row.metrics.peakBytes))} bytes; payload ${sum(attempts, "payloadBytes")} bytes; generation ${number(sum(attempts, "generationSeconds"))} s; validation ${number(sum(attempts, "validationSeconds"))} s.`, "");
  }
  lines.push("## Synthetic 50/50 type mixture", "");
  for (const type of [...new Set(cells.map(cell => cell.type))]) {
    const pair = cells.filter(cell => cell.type === type);
    lines.push(`- ${type}: ${pair.length === 2 && pair.every(cell => cell.complete) ? number(100 * (pair[0].rate + pair[1].rate) / 2) + "%" : "incomplete"}`);
  }
  lines.push("", "## Whole-form campaigns", "", "Campaign episodes share limiter state; no binomial confidence interval applies.", "");
  const campaigns = [];
  for (const [name, rows] of groups) if (name.startsWith("whole:")) {
    const accepted = rows.filter(row => row.outcome === "accepted"), started = rows.filter(row => row.started);
    const complete = rows.length === 100 && rows.every(row => row.started && row.outcome !== "infrastructure_error" && row.metrics.metricsComplete);
    const cpu = rows.reduce((n, row) => n + row.metrics.cpuSeconds, 0), requests = sum(rows, "apiRequests"), elapsed = sum(rows, "elapsedSeconds");
    campaigns.push({ name, complete, accepted: accepted.length, cpu, requests, elapsed });
    lines.push(`### ${name}`, "", `Complete: ${complete}. Accepted action ${accepted.length}/${started.length} started; first attempt ${rows.filter(row => row.firstAttemptAccepted).length}.`,
      `Counts: ${JSON.stringify(counts(rows))}. Final types: ${JSON.stringify(Object.fromEntries([...new Set(rows.map(row => row.finalType))].map(type => [type, rows.filter(row => row.finalType === type).length])))}.`,
      `Generations ${sum(rows, "generations")}; submissions ${sum(rows, "submissions")}; requests ${requests}; HTTP 429 ${sum(rows, "rateLimited")}; waits ${number(sum(rows, "waitSeconds"))} s; actions ${sum(rows, "actions")}; max cookie jars ${Math.max(0, ...rows.map(row => row.cookieJars))}; payload ${sum(rows, "payloadBytes")} bytes.`,
      `Worker CPU ${number(cpu)} s; elapsed ${number(elapsed)} s; throughput ${elapsed ? number(60 * accepted.length / elapsed) : "undefined"} accepted actions/min.`, "");
  }
  const routes = campaigns.filter(campaign => campaign.complete && campaign.accepted > 0)
    .sort((a, b) => a.cpu / a.accepted - b.cpu / b.accepted || a.requests / a.accepted - b.requests / b.accepted || a.elapsed / a.accepted - b.elapsed / b.accepted);
  lines.push("## Least-cost completed route", "", routes.length ? `${routes[0].name}: worker CPU ${number(routes[0].cpu / routes[0].accepted)} s, API requests ${number(routes[0].requests / routes[0].accepted)}, elapsed ${number(routes[0].elapsed / routes[0].accepted)} s per accepted action; ${routes[0].accepted}/100 accepted.` : "No completed successful campaign.",
    "", "## Interpretation", "", "These synthetic local results do not measure production abuse reduction or universal accessibility. A separate consented human study remains M1-05. Incomplete runs and cells cannot close M1-04.", "");
  writeFileSync(join(directory, "report.md"), lines.join("\n"), { flag: "wx", mode: 0o600 });
}
