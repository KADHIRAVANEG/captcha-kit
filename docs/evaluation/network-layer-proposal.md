# Proposed network-aware protocol (draft)

Status: design draft; **not** part of registered M1 protocol 1.0.0. Do not merge its outcomes into the M1-04 baseline or change M1-04 caps after seeing results.

This proposal treats an “internet layer” as a separately measured network and application-abuse layer around the toolkit. The existing solver experiment measures challenge difficulty. A future version should measure complete application behavior under network latency, rate limiting, session changes, and ordinary automated requests. It must still run only against project-controlled endpoints and synthetic data.

## Proposed scope

1. Pin a complete application build, edge/reverse-proxy configuration, storage topology, host/region, TLS mode, client origin, and network conditions before the run.
2. Use the same frozen solver bundles, public browser/API routes, and protected-action check used by M1, but put the client behind the declared network path. No solver gets signing secrets or scorer state.
3. Record separately: challenge acceptance, protected-action count, denied requests, retries, elapsed time, transport errors, request volume, egress bytes, and CPU/memory/cost. Include a no-CAPTCHA application baseline to estimate what the added layer changes.
4. Test permitted session and IP variation with a bounded set of client identities and documented rates. Do not infer real-world botnet resistance from one host or a few IPs.
5. Run a consented accessibility/usability arm independently. Latency and extra challenges must be reflected in legitimate-user completion, not only attacker cost.
6. Report successful routes and failure modes, including the easiest allowed alternative. Separate the effect of CAPTCHA content from the effect of rate limits, network delay, and application policy.

## Protocol registration gate

Before execution, publish a new version with a threat model, fixed scenarios and sample counts, network trace/latency recipe, cost ceiling, service owner approval, data-retention rules, stopping conditions, and analysis plan. Preserve the M1-04 report unchanged as the local baseline. Do not send probes to third-party CAPTCHA services or unrelated websites.

The precise meaning of “internet layer” is pending the maintainer's choice. This draft assumes a network-aware evaluation, not a hosted verification product or online AI solver service.
