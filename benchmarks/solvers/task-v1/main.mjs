import { readFileSync } from "node:fs";
import { decodePng } from "./png.mjs";

const { glyphs, shapes } = JSON.parse(readFileSync(new URL("./templates.json", import.meta.url)));
const categories = Object.keys(shapes);
const foreground = (pixel, background = 250) => pixel[3] > 100 && Math.max(Math.abs(pixel[0] - background), Math.abs(pixel[1] - background), Math.abs(pixel[2] - background)) > 35;
function shapeAt(image, cx, cy, cellSize) {
  let winner = null, lowest = Infinity;
  for (const name of categories) {
    const template = shapes[name];
    let error = 0;
    for (let y = 8; y < 52; y += 2) for (let x = 8; x < 52; x += 2) {
      const pixel = image.at(cx + (x - 30) * cellSize / 60, cy + (y - 30) * cellSize / 60);
      const actual = foreground(pixel);
      if (actual !== (template[y * 60 + x] === "1")) error++;
    }
    if (error < lowest) { lowest = error; winner = name; }
  }
  return winner;
}
function ocr(image, length) {
  const baseline = image.height / 2;
  let answer = "";
  for (let i = 0; i < length; i++) {
    const cx = image.width * (i + 1) / (length + 1);
    let best = Infinity, winner = "";
    for (let shift = -4; shift <= 4; shift += 2) {
      const sample = new Uint8Array(30 * 42);
      for (let y = 0; y < 42; y++) for (let x = 0; x < 30; x++) {
        const pixel = image.at(Math.round(cx - 15 + x), Math.round(baseline - 21 + y + shift));
        sample[y * 30 + x] = pixel[0] + pixel[1] + pixel[2] < 570 ? 1 : 0;
      }
      for (const [ch, variants] of Object.entries(glyphs)) for (const variant of variants) {
        let error = 0;
        for (let p = 0; p < sample.length; p++) if (sample[p] !== (variant[p] === "1" ? 1 : 0)) error++;
        if (error < best) { best = error; winner = ch; }
      }
    }
    answer += winner;
  }
  return answer;
}
function solveAnswer(payload) {
  const data = payload.clientData;
  if (payload.type === "math") {
    const match = /^(\d+) ([-+*]) (\d+)$/.exec(data.question);
    if (!match) return null;
    const a = Number(match[1]), b = Number(match[3]);
    return match[2] === "+" ? a + b : match[2] === "-" ? a - b : a * b;
  }
  if (payload.type === "text") {
    const length = data.width === 260 ? 8 : 6;
    return ocr(decodePng(data.image), length);
  }
  if (payload.type === "slider") {
    const image = decodePng(data.backgroundImage), y = data.pieceStartY + data.pieceSize / 2;
    const found = [];
    for (let x = 0; x < image.width; x++) if (image.at(x, y)[3] < 100) found.push(x);
    return found.length ? { x: Math.round((found[0] + found.at(-1)) / 2) } : null;
  }
  if (payload.type === "rotate") {
    const image = decodePng(data.image), c = data.size / 2, points = [];
    for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
      const pixel = image.at(x, y);
      if (pixel[2] > pixel[0] + 60 && pixel[2] > pixel[1] + 45) points.push({ x, y, r: (x - c) ** 2 + (y - c) ** 2 });
    }
    points.sort((a, b) => b.r - a.r);
    if (!points.length) return null;
    const tip = points.slice(0, Math.min(2, points.length));
    const x = tip.reduce((s, p) => s + p.x, 0) / tip.length - c;
    const y = tip.reduce((s, p) => s + p.y, 0) / tip.length - c;
    return { rotationDeg: ((-Math.atan2(x, -y) * 180 / Math.PI) + 360) % 360 };
  }
  if (payload.type === "image-select") {
    const image = decodePng(data.image), target = /Select all (.+)s$/.exec(data.prompt)?.[1];
    if (!target) return null;
    const indices = [];
    for (let i = 0; i < data.itemCount; i++) if (shapeAt(image, (i % data.cols + 0.5) * data.cellSize,
      (Math.floor(i / data.cols) + 0.5) * data.cellSize, data.cellSize) === target) indices.push(i);
    return { indices };
  }
  if (payload.type === "odd-one-out") {
    const image = decodePng(data.image), names = [], colors = [];
    for (let i = 0; i < data.itemCount; i++) {
      const cx = (i % data.cols + 0.5) * data.cellSize, cy = (Math.floor(i / data.cols) + 0.5) * data.cellSize;
      names.push(shapeAt(image, cx, cy, data.cellSize));
      const pixel = image.at(cx, cy);
      colors.push([pixel[0], pixel[1], pixel[2]].map(v => Math.round(v / 24)).join("/"));
    }
    for (const values of [colors, names]) {
      const counts = new Map(values.map(value => [value, values.filter(other => other === value).length]));
      const index = values.findIndex(value => counts.get(value) === 1);
      if (index >= 0) return { index };
    }
    return null;
  }
  if (payload.type === "drag-drop") {
    const image = decodePng(data.itemsImage), cols = Math.ceil(Math.sqrt(data.itemCount)), placements = {};
    for (let i = 0; i < data.itemCount; i++) {
      const name = shapeAt(image, (i % cols + 0.5) * data.itemSize, (Math.floor(i / cols) + 0.5) * data.itemSize, data.itemSize);
      placements[i] = data.zoneLabels.indexOf(name);
    }
    return { placements };
  }
  return null;
}
export function solve({ payload }) {
  const answer = solveAnswer(payload);
  return answer === null ? { kind: "abstain" } : { kind: "answer", answer };
}
export function step({ scenario, startingType, history }) {
  const latest = history.at(-1);
  if (!latest) return { action: "stop" };
  if (latest.response.status === 422 && scenario === "F3") return { action: "generate", type: startingType, jar: 0 };
  if (latest.response.status !== 200 || latest.action.action !== "generate") return { action: "stop" };
  if (scenario === "F2" && latest.response.body.type !== "math") return { action: "generate", type: "math", jar: 0 };
  const answer = solveAnswer(latest.response.body);
  if (answer === null) return { action: "stop" };
  return { action: "submit", type: latest.response.body.type, jar: 0, token: latest.response.body.token, answer };
}
