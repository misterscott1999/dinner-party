// Downloads a Material Symbols Rounded font that holds only the icons listed in lib/icons.ts,
// into app/fonts/material-symbols-rounded.woff2 (served from this PC; phones never call Google).
// Run after changing the list:  node scripts/fetch-icons.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(root, "lib/icons.ts"), "utf8");
const list = src.slice(src.indexOf("["), src.indexOf("] as const"));
const names = [...new Set([...list.matchAll(/"([a-z0-9_]+)"/g)].map((m) => m[1]))].sort();
if (!names.length) throw new Error("No icon names found in lib/icons.ts");

// Axes: optical size 20-48, weight 400-600, fill 0-1 (filled when active), grade 0.
const css = `https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,400..600,0..1,0&icon_names=${names.join(",")}&display=block`;
const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const res = await fetch(css, { headers: { "User-Agent": ua } });
if (!res.ok) throw new Error(`Google Fonts CSS: ${res.status}`);
const url = (await res.text()).match(/url\((https:[^)]+)\)\s*format\('woff2'\)/)?.[1];
if (!url) throw new Error("No woff2 URL in the Google Fonts CSS");
const font = await fetch(url, { headers: { "User-Agent": ua } });
if (!font.ok) throw new Error(`Font download: ${font.status}`);
const out = path.join(root, "app/fonts/material-symbols-rounded.woff2");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.from(await font.arrayBuffer()));
console.log(`${names.length} icons, ${fs.statSync(out).size} bytes -> ${path.relative(root, out)}`);
