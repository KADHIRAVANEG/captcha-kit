import { inflateSync } from "node:zlib";

export function decodePng(url) {
  if (typeof url !== "string" || !url.startsWith("data:image/png;base64,")) throw new Error("Expected public PNG");
  const bytes = Buffer.from(url.slice(22), "base64");
  if (!bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw new Error("Invalid PNG");
  let offset = 8, width, height, depth, color, palette, transparency;
  const chunks = [];
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset), type = bytes.toString("ascii", offset + 4, offset + 8);
    if (length > bytes.length - offset - 12) throw new Error("Invalid PNG chunk");
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") { width = data.readUInt32BE(0); height = data.readUInt32BE(4); depth = data[8]; color = data[9]; if (data[12] !== 0) throw new Error("Interlaced PNG unsupported"); }
    else if (type === "PLTE") palette = data;
    else if (type === "tRNS") transparency = data;
    else if (type === "IDAT") chunks.push(data);
    else if (type === "IEND") break;
    offset += length + 12;
  }
  if (!width || !height || width * height > 5_000_000 || depth !== 8 || ![0, 2, 3, 4, 6].includes(color)) throw new Error("Unsupported PNG");
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[color];
  const stride = width * channels, raw = inflateSync(Buffer.concat(chunks), { maxOutputLength: (stride + 1) * height });
  if (raw.length !== (stride + 1) * height) throw new Error("Invalid PNG scanlines");
  const pixels = new Uint8Array(width * height * 4);
  let previous = Buffer.alloc(stride), cursor = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[cursor++], scan = Buffer.from(raw.subarray(cursor, cursor + stride)); cursor += stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? scan[x - channels] : 0, b = previous[x], c = x >= channels ? previous[x - channels] : 0;
      let predictor = 0;
      if (filter === 1) predictor = a;
      else if (filter === 2) predictor = b;
      else if (filter === 3) predictor = Math.floor((a + b) / 2);
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); predictor = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      else if (filter !== 0) throw new Error("Unsupported PNG filter");
      scan[x] = (scan[x] + predictor) & 255;
    }
    for (let x = 0; x < width; x++) {
      const from = x * channels, to = (y * width + x) * 4;
      if (color === 0 || color === 4) pixels.set([scan[from], scan[from], scan[from], color === 4 ? scan[from + 1] : 255], to);
      else if (color === 2 || color === 6) pixels.set([scan[from], scan[from + 1], scan[from + 2], color === 6 ? scan[from + 3] : 255], to);
      else { const index = scan[from]; pixels.set([palette?.[index * 3] ?? 0, palette?.[index * 3 + 1] ?? 0, palette?.[index * 3 + 2] ?? 0, transparency?.[index] ?? 255], to); }
    }
    previous = scan;
  }
  return { width, height, pixels, at(x, y) { const p = (Math.floor(y) * width + Math.floor(x)) * 4; return pixels.subarray(p, p + 4); } };
}
