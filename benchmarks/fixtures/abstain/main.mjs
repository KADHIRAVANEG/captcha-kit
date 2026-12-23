// Transport fixture, not a solver. It never inspects or answers a challenge.
export function solve() { return { kind: "abstain" }; }
export function step() { return { action: "stop" }; }
