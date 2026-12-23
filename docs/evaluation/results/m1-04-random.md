# M1-04 automated evaluation

Run: df2a4190-00ab-419b-8ed9-7805d51279f0; protocol: captcha-kit-m1-v1 1.0.0 (e9160ec97cd9251462c5da55ea3016aa440ea364ead0299a4c42083ded669cf3).
Source: d442c5c1a5ce8ee0e0f1c3057a949c5fb47e13eb; dirty: false. Solver: random cbf1ff6ccbb78ec1b5a5fddef675576583c9e17907367fc790d7e0626be7891c.
Host: linux/x64/7.3.7-2-cachyos; Node v24.24.0; CPU AMD Ryzen 7 7435HS; RAM 24855363584 bytes.
Worker image: sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8; Redis image: redis@sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe; schedule seed: 15564d4c-8399-4936-b350-276f92570888.
Complete: true. Planned 7000; started 7000; attempted 7000; finalized 7000; infrastructure 0; unrun 0.
Stage CPU 28.304 seconds; stage wall 31.941 seconds.

Worker startup: 3.972 elapsed seconds across 14 cells/campaigns.
Worker warm-up: 0.320 elapsed seconds across 70 cases.

## Single challenge cells

Wilson intervals are shown only for complete independent cells. Rates include all attempted terminal outcomes except infrastructure errors; incomplete cells have no efficacy estimate.

### single:image-select.variant

Counts: {"accepted":0,"rejected":500,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 0.
Success 0.000%; 95% Wilson 0.000–0.762%.
Solve time on accepted cases: 0 successes; quantiles suppressed.
All attempts: elapsed 1.592 s; worker CPU 0.077 s; peak worker memory 22855680 bytes; payload 3648831 bytes; generation 1.189 s; validation 0.006 s.

### single:rotate.variant

Counts: {"accepted":13,"rejected":487,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 13.
Success 2.600%; 95% Wilson 1.526–4.397%.
Solve time on accepted cases: 13 successes; quantiles suppressed.
All attempts: elapsed 1.641 s; worker CPU 0.076 s; peak worker memory 17596416 bytes; payload 4899352 bytes; generation 1.239 s; validation 0.007 s.

### single:math.default

Counts: {"accepted":17,"rejected":483,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 17.
Success 3.400%; 95% Wilson 2.133–5.377%.
Solve time on accepted cases: 17 successes; quantiles suppressed.
All attempts: elapsed 0.243 s; worker CPU 0.031 s; peak worker memory 15843328 bytes; payload 75090 bytes; generation 0.011 s; validation 0.003 s.

### single:slider.variant

Counts: {"accepted":20,"rejected":480,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 20.
Success 4.000%; 95% Wilson 2.604–6.097%.
Solve time on accepted cases: median 0.000 s; p95 0.001 s.
All attempts: elapsed 2.562 s; worker CPU 0.093 s; peak worker memory 17166336 bytes; payload 3386869 bytes; generation 2.125 s; validation 0.007 s.

### single:odd-one-out.variant

Counts: {"accepted":70,"rejected":430,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 70.
Success 14.000%; 95% Wilson 11.232–17.317%.
Solve time on accepted cases: median 0.000 s; p95 0.001 s.
All attempts: elapsed 1.333 s; worker CPU 0.072 s; peak worker memory 17387520 bytes; payload 1561684 bytes; generation 0.961 s; validation 0.006 s.

### single:rotate.default

Counts: {"accepted":17,"rejected":483,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 17.
Success 3.400%; 95% Wilson 2.133–5.377%.
Solve time on accepted cases: 17 successes; quantiles suppressed.
All attempts: elapsed 1.556 s; worker CPU 0.080 s; peak worker memory 16998400 bytes; payload 3952656 bytes; generation 1.157 s; validation 0.005 s.

### single:drag-drop.variant

Counts: {"accepted":0,"rejected":500,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 0.
Success 0.000%; 95% Wilson 0.000–0.762%.
Solve time on accepted cases: 0 successes; quantiles suppressed.
All attempts: elapsed 2.473 s; worker CPU 0.102 s; peak worker memory 16756736 bytes; payload 4130996 bytes; generation 2.026 s; validation 0.011 s.

### single:slider.default

Counts: {"accepted":27,"rejected":473,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 27.
Success 5.400%; 95% Wilson 3.737–7.743%.
Solve time on accepted cases: median 0.000 s; p95 0.001 s.
All attempts: elapsed 2.213 s; worker CPU 0.083 s; peak worker memory 17854464 bytes; payload 2695920 bytes; generation 1.827 s; validation 0.003 s.

### single:odd-one-out.default

Counts: {"accepted":85,"rejected":415,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 85.
Success 17.000%; 95% Wilson 13.962–20.541%.
Solve time on accepted cases: median 0.000 s; p95 0.000 s.
All attempts: elapsed 1.118 s; worker CPU 0.061 s; peak worker memory 17661952 bytes; payload 1154268 bytes; generation 0.805 s; validation 0.003 s.

### single:image-select.default

Counts: {"accepted":0,"rejected":500,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 0.
Success 0.000%; 95% Wilson 0.000–0.762%.
Solve time on accepted cases: 0 successes; quantiles suppressed.
All attempts: elapsed 1.453 s; worker CPU 0.075 s; peak worker memory 17645568 bytes; payload 2792238 bytes; generation 1.085 s; validation 0.007 s.

### single:text.variant

Counts: {"accepted":0,"rejected":500,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 0.
Success 0.000%; 95% Wilson 0.000–0.762%.
Solve time on accepted cases: 0 successes; quantiles suppressed.
All attempts: elapsed 2.760 s; worker CPU 0.100 s; peak worker memory 16756736 bytes; payload 4674960 bytes; generation 2.311 s; validation 0.008 s.

### single:drag-drop.default

Counts: {"accepted":0,"rejected":500,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 0.
Success 0.000%; 95% Wilson 0.000–0.762%.
Solve time on accepted cases: 0 successes; quantiles suppressed.
All attempts: elapsed 2.031 s; worker CPU 0.097 s; peak worker memory 17993728 bytes; payload 2184696 bytes; generation 1.619 s; validation 0.008 s.

### single:text.default

Counts: {"accepted":0,"rejected":500,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 0.
Success 0.000%; 95% Wilson 0.000–0.762%.
Solve time on accepted cases: 0 successes; quantiles suppressed.
All attempts: elapsed 2.280 s; worker CPU 0.091 s; peak worker memory 17313792 bytes; payload 3682120 bytes; generation 1.863 s; validation 0.007 s.

### single:math.variant

Counts: {"accepted":0,"rejected":500,"timeout":0,"solver_error":0,"abstained":0,"rate_limited":0,"expired":0,"infrastructure_error":0,"not_run":0}. Attempted 500/500; accepted 0.
Success 0.000%; 95% Wilson 0.000–0.762%.
Solve time on accepted cases: 0 successes; quantiles suppressed.
All attempts: elapsed 0.228 s; worker CPU 0.034 s; peak worker memory 18468864 bytes; payload 75562 bytes; generation 0.010 s; validation 0.002 s.

## Synthetic 50/50 type mixture

- image-select: 0.000%
- rotate: 3.000%
- math: 1.700%
- slider: 4.700%
- odd-one-out: 15.500%
- drag-drop: 0.000%
- text: 0.000%

## Whole-form campaigns

Campaign episodes share limiter state; no binomial confidence interval applies.

## Least-cost completed route

No completed successful campaign.

## Interpretation

These synthetic local results do not measure production abuse reduction or universal accessibility. A separate consented human study remains M1-05. Incomplete runs and cells cannot close M1-04.
