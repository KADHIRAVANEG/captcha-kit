# M0 completion evidence: scope, CI, and fresh baseline

Date: 2026-12-20. Tasks: M0-01, M0-02, M0-03, M0-04.

## Tested source and ownership

- Candidate: [`f0c2507ecef77c797a7ccbdecec7b46d9a7d8357`](https://github.com/KADHIRAVANEG/captcha-kit/commit/f0c2507ecef77c797a7ccbdecec7b46d9a7d8357) on `Features`.
- Source tree: `58da46d19a75000395696a948dcd5608f43bb89f`.
- Lockfile SHA-256: `41e43c5af12079c049c95cd08025773c1e5cdaecd94def5b75e23a155888c10a`.
- Accountable maintainer: KADHIRAVANEG. Implementation and technical consistency review: Codex.
- [Scope decision](../decisions/0001-toolkit-scope.md) adopts the previously accepted toolkit-first roadmap. Independent human/security review is not claimed.
- This report and checklist updates follow the tested candidate as documentation-only changes. They do not claim that future implementation commits inherit these results.

## M0-02: actual GitHub verification

[CI run 50572394308](https://github.com/KADHIRAVANEG/captcha-kit/actions/runs/50572394308) completed successfully for the exact candidate above, triggered by a push to `Features`. The workflow now also supports `main` pushes, pull requests to `main`, and manual dispatch.

| Job | Runtime observed in setup logs | Result | Integration evidence |
|---|---|---|---|
| [verify (22)](https://github.com/KADHIRAVANEG/captcha-kit/actions/runs/50572394308/job/156047106502) | Node v22.24.0 | Success | 73 library + 6 HTTP passed; zero skips |
| [verify (24)](https://github.com/KADHIRAVANEG/captcha-kit/actions/runs/50572394308/job/156047106643) | Node v24.24.0 | Success | 73 library + 6 HTTP passed; zero skips; 5 Chromium browser tests passed |
| [verify (26)](https://github.com/KADHIRAVANEG/captcha-kit/actions/runs/50572394308/job/156047106242) | Node v26.15.0 | Success | 73 library + 6 HTTP passed; zero skips |

All three jobs also passed lint, five report-guard tests, dependency-ordered builds, packed-export checks, isolated consumer installation, and the production dependency audit.

No merge or package publication was performed. The decision to cover `Features` directly closes the roadmap's alternative to opening a pull request for verification.

## M0-03: Redis cases cannot silently disappear

`test:ci` requires a Redis URL, runs both suites, validates structured results, and rejects skipped, failed, missing, empty, or inconsistent evidence. The observed reports include all four real Redis library cases and the two-instance session-bound Redis HTTP case.

Five report-guard tests verify acceptance of valid reports and rejection of skipped/missing Redis cases, failed assertions, empty/inconsistent totals, skipped/failed HTTP cases, and a missing Redis URL. Ordinary Redis-free developer commands remain available; release/CI uses the strict gate.

The GitHub run retains `test-evidence-node-22`, `test-evidence-node-24`, and `test-evidence-node-26` artifacts containing `vitest.json` and `http.xml`. Artifact retention is controlled by GitHub, so this report records the durable run/job links and summaries rather than promising indefinite artifact availability.

## M0-04: isolated local baseline

The local baseline was created with `git archive` of the exact candidate into a new temporary source directory. Assertions confirmed no `node_modules` and no package `dist` directories before installation, and no `dist` directories after `npm ci`. The dependency-ordered build therefore ran without existing package output.

| Environment | Observed value |
|---|---|
| OS | CachyOS |
| Kernel / architecture | 7.3.7-2-cachyos / x86_64 |
| Available logical CPUs | 16 |
| Node / npm | v26.14.0 / 12.2.3 |
| Redis | Redis server v=7.4.12 sha=00000000:0 malloc=jemalloc-5.3.0 bits=64 build=97c9b7ac751c8f00 |
| Monospace font | NotoSansMono-Regular.ttf: "Noto Sans Mono" "Regular" |
| Browser | Brave Browser 158.1.100.62 unknown |

Local browser checks used an existing Brave/Chromium executable with `BROWSER_NO_SANDBOX=1` for this environment. The hosted Node 24 job separately passed with Playwright's installed Chromium on Ubuntu. This is not evidence for Firefox, WebKit, or manual screen-reader use.

Commands were run sequentially from the isolated source with `CI=true` and `REDIS_URL=redis://127.0.0.1:16379`. Browser configuration explicitly uses its own in-memory backend.

| Command | Exit | Duration |
|---|---|---|
| `npm ci` | 0 | 1.76 s |
| `npm run release:check` | 0 | 31.32 s |
| `npm run test:browser` | 0 | 7.92 s |
| `npm run release:pack` | 0 | 18.71 s |

These durations are single observed executions, not performance targets or benchmark results.

Observed results:

- `release:check`: lint, 5 guard tests, all builds, 73 library tests, 6 HTTP tests, packed exports, isolated ESM/CJS runtime and declaration checks, and production audit passed.
- `test:browser`: 5 tests passed, covering keyboard alternative/success, rejection/recovery, all-type control/axe checks, expiry/network recovery, and mobile overflow.
- `release:pack`: 10 unpublished public-package tarballs and a checksum manifest generated.
- Production audit reported zero vulnerabilities for this run.
- No library or HTTP cases were skipped.

The baseline found an inherited-environment issue in the earlier `4af2406` candidate: Playwright inherited `REDIS_URL` and the demo required `SESSION_SECRET`. Candidate `f0c2507` explicitly uses an in-memory browser fixture; the entire clean baseline was repeated afterward. The failed attempt was not counted as completion evidence.

### Local evidence integrity

Raw logs, environment metadata, structured reports, and the artifact manifest are retained locally under `artifacts/m0-baseline-f0c2507/` (ignored generated files). They are not source files or promised GitHub-hosted downloads.

| Local evidence file | SHA-256 |
|---|---|
| vitest.json | `5c82fce57e3887ed05b61f4bb45abc15b1ebc69a02d0dacfbb16de329fac2792` |
| http.xml | `695d3511a3c1ddb642b6cc6f34144ee2c3e25867e4c26b5fd1108ac0e7374fa6` |
| manifest.json | `9165194e05a27368b564c4341921ba3ea7086cfe4a666c300613a97d687f154e` |

The manifest records individual tarball hashes. Toolkit-package versions remain 0.2.0; packaging does not mean those versions were published.

## Reproduction

From the tested commit in a fresh checkout, with Redis 7 available on the configured port:

```bash
npm ci
REDIS_URL=redis://127.0.0.1:16379 npm run release:check
npx playwright install chromium
npm run test:browser
npm run release:pack
```

Use the existing-browser variables in [testing](../testing.md) when appropriate. Network access is required for dependency installation, consumer installation, and audit. A current checkout may differ from the candidate; record its commit and rerun rather than attributing this evidence to changed code.

## Limits and next task

M0 establishes a truthful scope and a trustworthy implementation baseline. It does not establish bot resistance, a real user pilot, manual accessibility, all-platform support, registry publication, or independent review.

Next: M1-01, the evaluation protocol. All later checklist boxes remain open.

VERDICT: PASS
