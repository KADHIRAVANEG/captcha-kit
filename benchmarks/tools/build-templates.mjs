import { writeFileSync } from "node:fs";
import sharp from "sharp";

const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const icons = ["circle", "square", "triangle", "star", "heart"];
const glyphs = {};
for (const ch of chars) for (const size of [24, 26, 28]) for (const angle of [-12, -6, 0, 6, 12]) {
  const svg = `<svg width="30" height="42"><rect width="30" height="42" fill="#f0f0f0"/><text x="15" y="21" font-size="${size}" fill="#555" text-anchor="middle" transform="rotate(${angle} 15 21)" font-family="monospace" font-weight="bold">${ch}</text></svg>`;
  const { data } = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const mask = [];
  for (let p = 0; p < data.length; p += 3) mask.push(data[p] < 190 ? 1 : 0);
  (glyphs[ch] ??= []).push(mask.join(""));
}
const shapes = {};
for (const icon of icons) {
  const d = icon === "circle" ? `<circle cx="30" cy="30" r="18"/>` :
    icon === "square" ? `<rect x="12" y="12" width="36" height="36"/>` :
    icon === "triangle" ? `<polygon points="30 12, 12 48, 48 48"/>` :
    icon === "star" ? `<polygon points="30 12,35 24,47 24,38 32,42 46,30 38,18 46,22 32,13 24,25 24"/>` :
    `<path d="M 30 40 C 7 22, 19 14, 30 23 C 41 14, 53 22, 30 40 Z"/>`;
  const { data } = await sharp(Buffer.from(`<svg width="60" height="60"><rect width="60" height="60" fill="#fafafa"/><g fill="#555">${d}</g></svg>`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const mask = [];
  for (let p = 0; p < data.length; p += 3) mask.push(data[p] < 220 ? 1 : 0);
  shapes[icon] = mask.join("");
}
writeFileSync(new URL("../solvers/task-v1/templates.json", import.meta.url), JSON.stringify({ glyphs, shapes }) + "\n");
