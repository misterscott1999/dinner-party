// Draws the app icon (a plate with a fork, knife and party confetti on tomato red) as PNGs, no image libraries needed.
// Run: node scripts/make-icons.mjs
import fs from "node:fs";
import zlib from "node:zlib";

const RED = [184, 68, 26];
const CREAM = [251, 246, 238];
const SAND = [235, 220, 200];
const GOLD = [250, 196, 72];
const MINT = [150, 210, 170];
// [x, y, radius, color] on a 512 design. Corner pieces may be cropped on round icons; that is fine.
const CONFETTI = [
  [182, 84, 13, GOLD], [256, 62, 9, CREAM], [330, 84, 13, MINT],
  [178, 432, 11, MINT], [256, 452, 13, GOLD], [334, 432, 9, CREAM],
  [70, 70, 14, GOLD], [128, 48, 8, MINT], [442, 64, 12, CREAM], [470, 120, 8, GOLD],
  [60, 450, 10, CREAM], [112, 474, 13, GOLD], [448, 452, 14, MINT], [476, 396, 8, CREAM],
];

function draw(size) {
  const px = Buffer.alloc(size * size * 3);
  const c = size / 2;
  const s = size / 512; // design at 512
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - c, dy = y - c;
      const r = Math.hypot(dx, dy);
      let col = RED;
      if (r < 170 * s) col = CREAM; // plate
      if (r < 120 * s && r > 108 * s) col = SAND; // plate rim
      // fork (left) and knife (right), cream on red
      const fx = x - 92 * s, kx = x - 420 * s;
      const inV = y > 130 * s && y < 390 * s;
      if (inV && Math.abs(fx) < 9 * s) col = CREAM;
      if (y > 130 * s && y < 210 * s && [-22, 0, 22].some((o) => Math.abs(fx - o * s) < 5 * s)) col = CREAM;
      if (y > 195 * s && y < 220 * s && Math.abs(fx) < 27 * s) col = CREAM;
      if (inV && kx > -12 * s && kx < 12 * s) col = CREAM;
      // party confetti around the plate
      for (const [cx, cy, cr, cc] of CONFETTI) if (Math.hypot(x - cx * s, y - cy * s) < cr * s) col = cc;
      const i = (y * size + x) * 3;
      px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2];
    }
  }
  return png(size, px);
}

function png(size, rgb) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    rgb.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

fs.writeFileSync("public/icon-192.png", draw(192));
fs.writeFileSync("public/icon-512.png", draw(512));
fs.writeFileSync("app/apple-icon.png", draw(180));
fs.writeFileSync("app/icon.png", draw(64));
console.log("icons written");
