import { readFileSync } from "node:fs";
const configs = JSON.parse(readFileSync(new URL("./configurations.json", import.meta.url)));
let state = 0x51a7c0de;
function sample(max) {
  state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
  return Math.floor((state >>> 0) / 0x100000000 * max);
}
function answer(payload, configId) {
  const data = payload.clientData, options = configs[configId] ?? {};
  switch (payload.type) {
    case "math": { const max = options.maxOperand ?? 10, high = options.operators?.includes("*") ? Math.max(2 * max, max * max) : 2 * max; return 1 - max + sample(high + max); }
    case "text": { const charset = options.charset ?? "ABCDEFGHJKMNPQRSTUVWXYZ23456789", length = options.length ?? 6; return Array.from({ length }, () => charset[sample(charset.length)]).join(""); }
    case "slider": return { x: data.pieceSize + sample(data.width - 2 * data.pieceSize + 1) };
    case "rotate": return { rotationDeg: sample(360) };
    case "image-select": return { indices: Array.from({ length: data.itemCount }, (_, i) => i).filter(() => sample(2) === 1) };
    case "odd-one-out": return { index: sample(data.itemCount) };
    case "drag-drop": return { placements: Object.fromEntries(Array.from({ length: data.itemCount }, (_, i) => [i, sample(data.zoneCount)])) };
    default: return null;
  }
}
export function solve({ payload, configuration }) {
  const value = answer(payload, configuration);
  return value === null ? { kind: "abstain" } : { kind: "answer", answer: value };
}
export function step({ scenario, startingType, history }) {
  const latest = history.at(-1);
  if (!latest) return { action: "stop" };
  if (latest.response.status === 422 && scenario === "F3") return { action: "generate", type: startingType, jar: 0 };
  if (latest.response.status !== 200 || latest.action.action !== "generate") return { action: "stop" };
  if (scenario === "F2" && latest.response.body.type !== "math") return { action: "generate", type: "math", jar: 0 };
  const payload = latest.response.body;
  const value = answer(payload, payload.type + ".default");
  return value === null ? { action: "stop" } : { action: "submit", type: payload.type, jar: 0, token: payload.token, answer: value };
}
