import { db } from "./db";
import { listRecipes, type Recipe } from "./data";
import { addDays } from "./format";
import { mergeSources, type ShopLine, type Source } from "./ingredients";

// ---------- Settings ----------

export function getSetting(key: string, fallback = ""): string {
  const row = db().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string) {
  db().prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
}

export const defaultHeadcount = () => Math.max(1, Number(getSetting("default_headcount", "5")) || 5);

// ---------- Planner ----------

export type PlannedMeal = { date: string; headcount: number; recipe: Recipe };
export type Day = { date: string; meal: PlannedMeal | null };

export function weekDays(weekStart: string): Day[] {
  const end = addDays(weekStart, 6);
  const rows = db()
    .prepare("SELECT date, recipe_id, headcount FROM plan_meals WHERE date BETWEEN ? AND ? ORDER BY date")
    .all(weekStart, end) as { date: string; recipe_id: number; headcount: number }[];
  const recipes = new Map(listRecipes({ ids: rows.map((r) => r.recipe_id) }).map((r) => [r.id, r]));
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    const row = rows.find((r) => r.date === date);
    const recipe = row ? recipes.get(row.recipe_id) : undefined;
    return { date, meal: row && recipe ? { date, headcount: row.headcount, recipe } : null };
  });
}

export function mealOn(date: string): PlannedMeal | null {
  const row = db().prepare("SELECT recipe_id, headcount FROM plan_meals WHERE date = ?").get(date) as { recipe_id: number; headcount: number } | undefined;
  if (!row) return null;
  const recipe = listRecipes({ ids: [row.recipe_id] })[0];
  return recipe ? { date, headcount: row.headcount, recipe } : null;
}

export function setMeal(date: string, recipeId: number, headcount: number) {
  db()
    .prepare(`INSERT INTO plan_meals (date, recipe_id, headcount) VALUES (?, ?, ?)
      ON CONFLICT(date) DO UPDATE SET recipe_id = excluded.recipe_id`)
    .run(date, recipeId, headcount);
}

export function removeMeal(date: string) {
  db().prepare("DELETE FROM plan_meals WHERE date = ?").run(date);
}

export function changeHeadcount(date: string, delta: number) {
  db().prepare("UPDATE plan_meals SET headcount = MIN(20, MAX(1, headcount + ?)) WHERE date = ?").run(delta, date);
}

/** Was a chef meal (project_meal) planned in the two weeks before this one, or this week? */
export function recentProjectMeal(weekStart: string): boolean {
  const row = db()
    .prepare(`SELECT 1 FROM plan_meals p JOIN recipes r ON r.id = p.recipe_id
      WHERE r.project_meal = 1 AND p.date BETWEEN ? AND ? LIMIT 1`)
    .get(addDays(weekStart, -14), addDays(weekStart, 6));
  return !!row;
}

// ---------- Shopping ----------

export type ShopItem = ShopLine & {
  have: boolean;
  inCart: boolean;
  staple: boolean;
  qty: number;
  product: Product | null;
};

export type Product = { itemId: string; label: string; url: string; image: string; size: string };
type ProductRow = { key: string; item_id: string; label: string; url: string; image: string; size: string };
const toProduct = (p: ProductRow): Product => ({ itemId: p.item_id, label: p.label, url: p.url, image: p.image, size: p.size });

export function servingsOf(r: Recipe) {
  return r.servings && r.servings > 0 ? r.servings : r.kind === "combo" ? 5 : 4;
}

export function shoppingList(weekStart: string): ShopItem[] {
  const sources: Source[] = [];
  for (const day of weekDays(weekStart)) {
    if (!day.meal) continue;
    const r = day.meal.recipe;
    const factor = day.meal.headcount / servingsOf(r);
    const lines = r.kind === "combo" ? r.components : r.ingredients;
    for (const text of lines) {
      if (/^—.*—$/.test(text)) continue; // section headings
      sources.push({ kind: r.kind, text, factor, mealTitle: r.title, date: day.date });
    }
  }
  const lines = mergeSources(sources);
  const d = db();
  const staples = new Set((d.prepare("SELECT key FROM pantry_staples").all() as { key: string }[]).map((r) => r.key));
  const state = new Map(
    (d.prepare("SELECT key, have, qty, in_cart FROM shop_state WHERE week = ?").all(weekStart) as
      { key: string; have: number | null; qty: number | null; in_cart: number }[])
      .map((s) => [s.key, s]),
  );
  const products = new Map(
    (d.prepare("SELECT key, item_id, label, url, image, size FROM products").all() as ProductRow[]).map((p) => [p.key, toProduct(p)]),
  );
  return lines.map((l) => {
    const s = state.get(l.key);
    const staple = staples.has(l.key);
    return {
      ...l,
      staple,
      have: s?.have != null ? !!s.have : staple,
      inCart: !!s?.in_cart,
      qty: s?.qty != null ? s.qty : l.packages,
      product: products.get(l.key) ?? null,
    };
  });
}

export function setHave(week: string, key: string, have: boolean) {
  db()
    .prepare(`INSERT INTO shop_state (week, key, have) VALUES (?, ?, ?)
      ON CONFLICT(week, key) DO UPDATE SET have = excluded.have`)
    .run(week, key, have ? 1 : 0);
}

export function setInCart(week: string, key: string, inCart: boolean) {
  db()
    .prepare(`INSERT INTO shop_state (week, key, in_cart) VALUES (?, ?, ?)
      ON CONFLICT(week, key) DO UPDATE SET in_cart = excluded.in_cart`)
    .run(week, key, inCart ? 1 : 0);
}

export function setQty(week: string, key: string, qty: number) {
  db()
    .prepare(`INSERT INTO shop_state (week, key, qty) VALUES (?, ?, ?)
      ON CONFLICT(week, key) DO UPDATE SET qty = excluded.qty`)
    .run(week, key, Math.max(1, Math.min(50, qty)));
}

export function isStaple(key: string): boolean {
  return !!db().prepare("SELECT 1 FROM pantry_staples WHERE key = ?").get(key);
}

export function toggleStaple(key: string) {
  const d = db();
  if (d.prepare("SELECT 1 FROM pantry_staples WHERE key = ?").get(key)) d.prepare("DELETE FROM pantry_staples WHERE key = ?").run(key);
  else d.prepare("INSERT INTO pantry_staples (key) VALUES (?)").run(key);
}

export function getProduct(key: string): Product | null {
  const row = db().prepare("SELECT key, item_id, label, url, image, size FROM products WHERE key = ?").get(key) as ProductRow | undefined;
  return row ? toProduct(row) : null;
}

export function saveProduct(key: string, p: Omit<Product, "url"> & { url?: string }) {
  db()
    .prepare(`INSERT INTO products (key, item_id, label, url, image, size) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET item_id = excluded.item_id, label = excluded.label, url = excluded.url,
        image = excluded.image, size = excluded.size, updated_at = datetime('now')`)
    .run(key, p.itemId, p.label, p.url ?? `https://www.walmart.com/ip/${p.itemId}`, p.image, p.size);
}

export function removeProduct(key: string) {
  db().prepare("DELETE FROM products WHERE key = ?").run(key);
}
