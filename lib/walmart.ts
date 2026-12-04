// Walmart add-to-cart link: whoever opens it while signed in gets the items in their own cart.
// No logins, no passwords. Format (Walmart affiliate "Add to Cart"): items=ID|QTY,ID (qty 1 can be bare).

const CART_BASE = "https://www.walmart.com/sc/cart/addToCart";

/** Pull the numeric item id out of a pasted Walmart product link (…/ip/Some-Name/123456789) or a bare number. */
export function itemIdFrom(input: string): string | null {
  const s = input.trim();
  if (/^\d{5,15}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (!/(^|\.)walmart\.com$/i.test(u.hostname)) return null;
    const m = u.pathname.match(/\/ip\/(?:[^/]+\/)?(\d{5,15})(?:\/|$)/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

/** A readable name from the product link slug, e.g. "Great-Value-Long-Grain-Rice-5-lb" → "Great Value Long Grain Rice 5 lb". */
export function labelFromUrl(input: string): string {
  try {
    const m = new URL(input.trim()).pathname.match(/\/ip\/([^/]+)\/\d+/);
    return m ? decodeURIComponent(m[1]).replace(/-/g, " ").slice(0, 120) : "";
  } catch {
    return "";
  }
}

export function cartLink(items: { itemId: string; qty: number }[], storeId?: string): string {
  const merged = new Map<string, number>();
  for (const i of items) if (/^\d{5,15}$/.test(i.itemId) && i.qty > 0) merged.set(i.itemId, (merged.get(i.itemId) ?? 0) + Math.round(i.qty));
  const list = [...merged.entries()].map(([id, q]) => (q === 1 ? id : `${id}|${q}`)).join(",");
  const params = new URLSearchParams({ items: list });
  if (storeId && /^\d+$/.test(storeId)) params.set("storeId", storeId);
  // URLSearchParams encodes | and , — Walmart accepts the encoded form, but keep it readable.
  return `${CART_BASE}?${params.toString().replace(/%7C/gi, "|").replace(/%2C/gi, ",")}`;
}

/** What to search Walmart for, from a shopping-list name: "Rotisserie chicken or ground beef" → "Rotisserie chicken". */
export function ingredientQuery(name: string): string {
  return name.split(/\s+or\s+/i)[0].trim();
}

export function searchLink(query: string): string {
  return `https://www.walmart.com/search?q=${encodeURIComponent(query)}`;
}

export function storePage(storeId: string): string {
  return `https://www.walmart.com/store/${encodeURIComponent(storeId)}`;
}
