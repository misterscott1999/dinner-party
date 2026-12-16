// Walmart affiliate product API (walmart.io, Developer account). Server-only.
// Credentials live in data/walmart/: consumer-id.txt, key-version.txt, private-key.pem (git-ignored).
// Each request is signed with our private key; Walmart checks it against the public key we uploaded.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./db";
import { itemIdFrom } from "./walmart";

const DIR = path.join(DATA_DIR, "walmart");
const BASE = "https://developer.api.walmart.com/api-proxy/service/affil/product/v2";

type Creds = { consumerId: string; keyVersion: string; privateKey: string };
let creds: Creds | null | undefined;

function loadCreds(): Creds | null {
  if (creds !== undefined) return creds;
  try {
    creds = {
      consumerId: fs.readFileSync(path.join(DIR, "consumer-id.txt"), "utf8").trim(),
      keyVersion: fs.readFileSync(path.join(DIR, "key-version.txt"), "utf8").trim(),
      privateKey: fs.readFileSync(path.join(DIR, "private-key.pem"), "utf8"),
    };
    if (!creds.consumerId || !creds.keyVersion) creds = null;
  } catch {
    creds = null;
  }
  return creds;
}

export const walmartApiReady = () => loadCreds() !== null;

function signedHeaders(c: Creds): Record<string, string> {
  const ts = String(Date.now());
  // Walmart signs the header values in name order (consumer id, timestamp, key version), each ending in \n.
  const signature = crypto.createSign("RSA-SHA256").update(`${c.consumerId}\n${ts}\n${c.keyVersion}\n`).sign(c.privateKey, "base64");
  return {
    "WM_CONSUMER.ID": c.consumerId,
    "WM_CONSUMER.INTIMESTAMP": ts,
    "WM_SEC.KEY_VERSION": c.keyVersion,
    "WM_SEC.AUTH_SIGNATURE": signature,
    Accept: "application/json",
  };
}

// Small in-memory cache: searches for an hour, store prices/stock for 30 minutes.
const cache = new Map<string, { until: number; data: unknown }>();

async function getJson<T>(url: string, ttlMs: number): Promise<T | null> {
  const hit = cache.get(url);
  if (hit && hit.until > Date.now()) return hit.data as T;
  const c = loadCreds();
  if (!c) return null;
  try {
    const res = await fetch(url, { headers: signedHeaders(c), signal: AbortSignal.timeout(8000) });
    let data: T;
    if (res.ok) {
      data = (await res.json()) as T;
    } else {
      // "Results not found" (code 6001) is a real answer: none of those items exist on Walmart right now.
      const body = (await res.json().catch(() => null)) as { errors?: { code?: number }[] } | null;
      if (res.status !== 400 || !body?.errors?.some((e) => e.code === 6001)) {
        console.error(`[walmart] ${res.status} for ${url.replace(BASE, "")}`);
        return null;
      }
      data = { items: [] } as T;
    }
    cache.set(url, { until: Date.now() + ttlMs, data });
    if (cache.size > 500) cache.delete(cache.keys().next().value!);
    return data;
  } catch (e) {
    console.error(`[walmart] request failed: ${(e as Error).message}`);
    return null;
  }
}

type RawItem = {
  itemId: number;
  name: string;
  salePrice?: number;
  size?: string;
  thumbnailImage?: string;
  mediumImage?: string;
  largeImage?: string;
  shortDescription?: string;
  longDescription?: string;
  stock?: string;
  offerType?: string;
  marketplace?: boolean;
  sellerInfo?: string;
  attributes?: Record<string, string>;
  /** Item ids of the same product in other sizes, pack counts or flavors (item lookup only, not search). */
  variants?: number[];
};

export type Stock = "in" | "low" | "out" | "unknown";

export type WalmartItem = {
  itemId: string;
  name: string;
  size: string;
  price: number | null;
  image: string;
  /** Big photo for the product page. */
  bigImage: string;
  stock: Stock;
  /** "About 5 servings (label)", "Single serving", "Party size"… or "" when Walmart doesn't say. */
  servings: string;
  /** Short plain-text description. */
  about: string;
  /** A third-party seller's name; "" when Walmart sells it. */
  seller: string;
  /** Walmart sells it in stores, so it comes with a pickup or delivery order (not shipped separately). */
  pickup: boolean;
  /** How many packages are bundled ("(2 pack) …" is 2). */
  packs: number;
  /** Other sizes of the same product, with a short label each ("Single", "2-pack", "Plain"). */
  options?: (WalmartItem & { option: string })[];
  variantIds?: string[];
  attrs?: Record<string, string>;
};

/** Walmart's image server resizes on request: ask for a crisp 800px version. */
function bigVersion(url: string): string {
  if (!url) return "";
  const base = url.split("?")[0];
  return `${base}?odnHeight=800&odnWidth=800&odnBg=FFFFFF`;
}

const plain = (html?: string) =>
  (html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#?\w+;/g, " ").replace(/\s+/g, " ").trim();

/** "5.625 LBR" → "5.6 lb", "38 oz" stays. */
function niceSize(size?: string): string {
  const s = (size ?? "").trim();
  const m = s.match(/^([\d.]+)\s*(lbr?|lbs?|pounds?)$/i);
  if (m) return `${Math.round(parseFloat(m[1]) * 10) / 10} lb`;
  return s.replace(/\bfl oz\b/i, "fl oz");
}

/** How many it feeds, from the name or description. Label servings are often smaller than real portions. */
export function servingsFrom(name: string, text: string): string {
  if (/\b(single[- ]serve|single serving|for one)\b/i.test(name)) return "Single serving";
  const t = `${name}. ${text}`;
  const num = "(\\d+(?:\\.\\d+)?(?:\\s*(?:-|to)\\s*\\d+)?(?:\\s+1\\/2)?)";
  const patterns = [
    new RegExp(`\\b(?:serves|feeds)\\s+(?:up to\\s+)?${num}`, "i"),
    new RegExp(`\\babout\\s+${num}\\s+servings`, "i"),
    new RegExp(`\\b${num}\\s+servings\\s+per\\s+container`, "i"),
    new RegExp(`\\b${num}\\s+servings\\b`, "i"),
  ];
  for (const p of patterns) {
    const m = t.match(p);
    if (m && parseFloat(m[1]) > 0 && parseFloat(m[1]) < 100) return `About ${m[1].replace(/\s+1\/2/, "½")} servings (label)`;
  }
  if (/\bparty size\b/i.test(name)) return "Party size";
  if (/\bfamily size\b/i.test(name)) return "Family size";
  return "";
}

function stockOf(s?: string): Stock {
  const v = (s ?? "").toLowerCase();
  if (!v) return "unknown";
  if (v.includes("not")) return "out";
  if (v.includes("limited") || v.includes("last")) return "low";
  if (v.includes("available")) return "in";
  return "unknown";
}

function toItem(r: RawItem): WalmartItem {
  const short = plain(r.shortDescription);
  const long = plain(r.longDescription);
  return {
    itemId: String(r.itemId),
    name: r.name,
    size: niceSize(r.size),
    price: typeof r.salePrice === "number" ? r.salePrice : null,
    image: r.mediumImage || r.thumbnailImage || "",
    bigImage: bigVersion(r.largeImage || r.mediumImage || r.thumbnailImage || ""),
    stock: stockOf(r.stock),
    servings: servingsFrom(r.name, `${short} ${long}`),
    about: (short || long).slice(0, 600),
    seller: r.marketplace && r.sellerInfo && r.sellerInfo !== "Walmart.com" ? r.sellerInfo : "",
    pickup: /STORE/.test(r.offerType ?? ""),
    packs: Math.max(1, parseInt(r.attributes?.["Multipack Quantity"] ?? "", 10) || 1),
    variantIds: (r.variants ?? []).map(String),
    attrs: r.attributes ?? {},
  };
}

const PACKS = "Multipack Quantity";
const lower = (v?: string) => (v ?? "").trim().toLowerCase();

/** Short labels that tell a product's variants apart: "Single", "2-pack", "Plain · 4-pack". */
function optionLabels(items: WalmartItem[]): string[] {
  const names = [...new Set(items.flatMap((i) => Object.keys(i.attrs ?? {})))].filter(
    (n) => n !== PACKS && new Set(items.map((i) => lower(i.attrs?.[n]))).size > 1,
  );
  const packsDiffer = new Set(items.map((i) => i.packs)).size > 1;
  return items.map((i) => {
    const parts = names.map((n) => i.attrs?.[n] ?? "").filter(Boolean).map((v) => v.charAt(0).toUpperCase() + v.slice(1).toLowerCase());
    if (packsDiffer) parts.push(i.packs === 1 ? "Single" : `${i.packs}-pack`);
    return parts.join(" · ") || i.size || i.name;
  });
}

/** Price and stock for up to many items at one store (Walmart allows 20 ids per call). */
export async function storeLookup(itemIds: string[], storeId: string): Promise<Map<string, WalmartItem>> {
  return (await storeLookupDetailed(itemIds, storeId)).found;
}

/**
 * Like storeLookup, plus `missing`: ids Walmart answered for but didn't return. Those can't be bought right
 * now, and Walmart's add-to-cart link silently skips them (its search can still list them for a while).
 * Ids in a request that failed (network, Walmart down) are in neither, so we never warn on a guess.
 */
export async function storeLookupDetailed(itemIds: string[], storeId: string): Promise<{ found: Map<string, WalmartItem>; missing: Set<string> }> {
  const ids = [...new Set(itemIds.filter((id) => /^\d{5,15}$/.test(id)))];
  const found = new Map<string, WalmartItem>();
  const missing = new Set<string>();
  const store = /^\d+$/.test(storeId) ? `&storeId=${storeId}` : "";
  for (let i = 0; i < ids.length; i += 20) {
    const chunk = ids.slice(i, i + 20);
    const data = await getJson<{ items?: RawItem[] }>(`${BASE}/items?ids=${chunk.join(",")}${store}`, 30 * 60 * 1000);
    if (!data) continue;
    for (const r of data.items ?? []) found.set(String(r.itemId), toItem(r));
    for (const id of chunk) if (!found.has(id)) missing.add(id);
  }
  return { found, missing };
}

/** Search the Walmart catalog, then fill in our store's price and stock. In-stock items first. */
export async function searchProducts(query: string, storeId: string): Promise<WalmartItem[] | null> {
  // A pasted walmart.com product link (or the Walmart app's share text, or an item number): just that item.
  const link = query.match(/https?:\/\/\S+/)?.[0] ?? query;
  const pastedId = itemIdFrom(link);
  const q = query.trim().slice(0, 80);
  if (!q) return [];
  let found: WalmartItem[];
  if (pastedId) {
    found = [{ itemId: pastedId, name: "", size: "", price: null, image: "", bigImage: "", stock: "unknown", servings: "", about: "", seller: "", pickup: true, packs: 1 }];
  } else {
    const data = await getJson<{ items?: RawItem[] }>(`${BASE}/search?query=${encodeURIComponent(q)}&numItems=15`, 60 * 60 * 1000);
    if (!data) return null;
    found = (data.items ?? []).map(toItem);
  }
  const { found: local, missing } = await storeLookupDetailed(found.map((i) => i.itemId), storeId);
  const merged = found.flatMap((i) => {
    const l = local.get(i.itemId);
    if (l) return [{ ...l, servings: i.servings || l.servings, about: i.about || l.about }];
    if (pastedId) return [];
    // Search still lists some items Walmart can't sell right now; the cart link would skip them.
    return [{ ...i, stock: (missing.has(i.itemId) ? "out" : "unknown") as Stock }];
  });

  // Search tends to show one size of a product (often a 2-pack). The item lookup lists its other sizes:
  // fetch those too, so each product shows once, as the single pack, with the other sizes beside it.
  const known = new Map(merged.map((i) => [i.itemId, i]));
  const more = [...new Set(merged.flatMap((i) => i.variantIds ?? []))].filter((id) => !known.has(id)).slice(0, 60);
  if (more.length) for (const [id, v] of (await storeLookupDetailed(more, storeId)).found) known.set(id, v);

  const seen = new Set<string>();
  const products: WalmartItem[] = [];
  for (const hit of merged) {
    if (seen.has(hit.itemId)) continue;
    const family = [hit, ...(hit.variantIds ?? []).filter((id) => id !== hit.itemId).flatMap((id) => known.get(id) ?? [])]
      .filter((v, n, all) => all.findIndex((x) => x.itemId === v.itemId) === n);
    family.forEach((v) => seen.add(v.itemId));
    if (family.length === 1) {
      products.push(hit);
      continue;
    }
    // Default: the same flavor/kind as the search hit, in the fewest packs Walmart has in stock.
    const kind = (v: WalmartItem) => JSON.stringify(Object.entries(v.attrs ?? {}).filter(([k]) => k !== PACKS).map(([k, x]) => [k, lower(x)]).sort());
    const buyable = (v: WalmartItem) => v.stock !== "out";
    const pick =
      family.filter((v) => kind(v) === kind(hit) && buyable(v)).sort((a, b) => a.packs - b.packs)[0] ??
      (buyable(hit) ? hit : family.find(buyable) ?? hit);
    const labels = optionLabels(family);
    const options = family
      .map((v, n) => ({ ...v, option: labels[n] }))
      .sort((a, b) => kind(a).localeCompare(kind(b)) || a.packs - b.packs);
    products.push({ ...pick, servings: pick.servings || hit.servings, options });
  }

  // Walmart's own, in-store items first; third-party sellers (often bulk cases, shipped) last.
  const stockRank: Record<Stock, number> = { in: 0, low: 1, unknown: 2, out: 3 };
  const sellerRank = (i: WalmartItem) => (i.seller ? 2 : i.pickup ? 0 : 1);
  return products
    .map((i, n) => ({ i, n }))
    .sort((a, b) => sellerRank(a.i) - sellerRank(b.i) || stockRank[a.i.stock] - stockRank[b.i.stock] || a.n - b.n)
    .map(({ i }) => i);
}

export const STOCK_LABEL: Record<Stock, { text: string; cls: string }> = {
  in: { text: "In stock", cls: "bg-gf-ok-container text-on-gf-ok-container" },
  low: { text: "Low stock", cls: "bg-gf-swap-container text-on-gf-swap-container" },
  out: { text: "Out at our store", cls: "bg-error-container text-on-error-container" },
  unknown: { text: "Stock unknown", cls: "bg-surface-container-highest text-on-surface-variant" },
};
