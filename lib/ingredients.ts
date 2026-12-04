// Parse "1 1/2 c. cherry tomatoes, halved" into amount + unit + name, scale it, and merge a week's worth.

export type Parsed = { qty: number | null; unit: string; name: string; key: string; raw: string };

const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875 };

const UNITS: [RegExp, string][] = [
  [/^(cups?|c)\b\.?/i, "cup"],
  [/^(tablespoons?|tbsps?|tbs|T)\b\.?/, "tbsp"],
  [/^(teaspoons?|tsps?|t)\b\.?/, "tsp"],
  [/^(pounds?|lbs?)\b\.?/i, "lb"],
  [/^(ounces?|oz)\b\.?/i, "oz"],
  [/^(grams?|g)\b\.?/i, "g"],
  [/^(kilograms?|kg)\b\.?/i, "kg"],
  [/^(milliliters?|ml)\b\.?/i, "ml"],
  [/^(liters?|l)\b\.?/i, "l"],
  [/^(quarts?|qt)\b\.?/i, "qt"],
  [/^(pints?|pt)\b\.?/i, "pt"],
  [/^(cloves?)\b/i, "clove"],
  [/^(cans?)\b/i, "can"],
  [/^(jars?)\b/i, "jar"],
  [/^(packages?|pkgs?|packets?)\b\.?/i, "package"],
  [/^(bags?)\b/i, "bag"],
  [/^(boxes|box)\b/i, "box"],
  [/^(bunch(es)?)\b/i, "bunch"],
  [/^(heads?)\b/i, "head"],
  [/^(slices?)\b/i, "slice"],
  [/^(sticks?)\b/i, "stick"],
  [/^(pinch(es)?|dash(es)?)\b/i, "pinch"],
];

const NUM = "(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?)";
const LEAD = new RegExp(`^(${NUM})(?:\\s*(?:-|–|to)\\s*(${NUM}))?\\s*`);

function toNumber(s: string): number {
  const parts = s.trim().split(/\s+/);
  return parts.reduce((sum, p) => {
    if (p.includes("/")) {
      const [a, b] = p.split("/").map(Number);
      return sum + (b ? a / b : 0);
    }
    return sum + Number(p);
  }, 0);
}

const DROP_WORDS = /\b(fresh|freshly|large|medium|small|chopped|minced|diced|sliced|finely|roughly|thinly|boneless|skinless|extra[- ]virgin|unsalted|salted|kosher|dried|packed|softened|melted|divided|optional|about|plus more|to taste|for serving|for garnish|room temperature)\b/gi;

export function ingredientKey(name: string): string {
  let k = name
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .split(",")[0]
    .replace(DROP_WORDS, " ")
    .replace(/[^a-z&' -]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (/\bsalt\b/.test(k)) return "salt";
  if (/black pepper|^pepper$|ground pepper/.test(k)) return "black pepper";
  k = k
    .split(" ")
    .map((w) => (w.length > 3 && w.endsWith("oes") ? w.slice(0, -2) : w.length > 3 && w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .join(" ");
  return k || name.toLowerCase().trim();
}

export function parseIngredient(raw: string): Parsed {
  let s = raw.trim();
  for (const [f, v] of Object.entries(FRACTIONS)) s = s.replace(new RegExp(`(\\d)?\\s*${f}`, "g"), (_, d) => `${d ? d + " " : ""}${v}`);
  s = s.replace(/(\d+) (0\.\d+)/g, (_, a, b) => String(Number(a) + Number(b)));

  let qty: number | null = null;
  const m = s.match(LEAD);
  if (m) {
    qty = toNumber(m[2] ?? m[1]); // a range "2-3" buys for the top end
    s = s.slice(m[0].length);
  }
  s = s.replace(/^\(.*?\)\s*/, ""); // "(14-oz.) can" → "can"
  let unit = "";
  for (const [re, u] of UNITS) {
    const um = s.match(re);
    if (um) {
      unit = u;
      s = s.slice(um[0].length).trim();
      break;
    }
  }
  s = s.replace(/^of\s+/i, "");
  // "boneless, skinless chicken breasts": commas between describing words aren't the end of the name.
  s = s.replace(/\b(boneless|skinless|large|medium|small|fresh|ripe|peeled|seedless|lean|low-sodium),\s*/gi, "$1 ");
  const name = s.split(",")[0].replace(/\s+/g, " ").trim() || raw.trim();
  let key = ingredientKey(name);
  if (unit === "can" && !key.startsWith("canned")) key = `canned ${key}`; // keep canned and fresh apart
  return { qty, unit, name, key, raw };
}

function nice(n: number): string {
  const whole = Math.floor(n + 1e-9);
  const frac = n - whole;
  const options: [number, string][] = [[0, ""], [0.25, "¼"], [1 / 3, "⅓"], [0.5, "½"], [2 / 3, "⅔"], [0.75, "¾"], [1, ""]];
  let best = options[0];
  for (const o of options) if (Math.abs(o[0] - frac) < Math.abs(best[0] - frac)) best = o;
  const w = best[0] === 1 ? whole + 1 : whole;
  if (w === 0 && !best[1]) return n > 0 ? "a little" : "0";
  return `${w || ""}${best[1]}`.trim() || "0";
}

export function formatAmount(qty: number, unit: string): string {
  const q = nice(qty);
  if (!unit) return q;
  const plural = qty > 1 && !["oz", "g", "kg", "ml", "l", "tbsp", "tsp", "lb", "qt", "pt"].includes(unit) ? (unit === "box" ? "es" : "s") : "";
  return `${q} ${unit}${plural}`;
}

/** Scale one ingredient line for display, e.g. in Cook Mode. */
export function scaleLine(raw: string, factor: number): string {
  if (Math.abs(factor - 1) < 0.01) return raw;
  const p = parseIngredient(raw);
  if (p.qty == null) return raw;
  return `${formatAmount(p.qty * factor, p.unit)} ${p.name}`;
}

// ---------- Merging a week ----------

export type Source = { kind: "recipe" | "combo"; text: string; factor: number; mealTitle: string; date: string };

export type ShopLine = {
  key: string;
  name: string;
  amounts: string[];
  packages: number;
  meals: { title: string; date: string }[];
};

// Produce sold one at a time. Everything else counted ("6 eggs", "4 chicken breasts") starts at one package.
const SOLD_EACH = /\b(avocado|onion|lemon|lime|bell pepper|cucumber|zucchini|sweet potato|russet potato|jalapeno|jalapeño|mango|eggplant|cabbage|cauliflower|head|squash|pineapple|cantaloupe)\b/;

const CONDIMENT = /\b(sauce|salsa|dressing|seasoning|syrup|ketchup|mustard|mayo|mayonnaise|pesto|vinegar|honey|sriracha|ranch|spice|marinade|glaze|oil)\b/;

export function mergeSources(sources: Source[]): ShopLine[] {
  const PACKAGE_UNITS = ["can", "jar", "package", "bag", "box"];
  type Group = { name: string; byUnit: Map<string, number>; counted: number; measured: boolean; meals: { title: string; date: string }[] };
  const groups = new Map<string, Group>();
  for (const s of sources) {
    const p = parseIngredient(s.text);
    const g: Group = groups.get(p.key) ?? { name: p.name, byUnit: new Map(), counted: 0, measured: false, meals: [] };
    if (s.kind === "combo") {
      // A combo component is one package per batch (combos serve about 5).
      // A bottle of sauce or jar of salsa covers a bigger crowd, so condiments stay at one.
      g.counted += CONDIMENT.test(p.key) ? 1 : Math.max(1, Math.ceil(s.factor - 0.01));
    } else if (p.qty != null && (PACKAGE_UNITS.includes(p.unit) || (!p.unit && SOLD_EACH.test(p.key)))) {
      // "2 cans tomatoes", "3 avocados": one cart item each.
      const q = p.qty * s.factor;
      g.byUnit.set(p.unit, (g.byUnit.get(p.unit) ?? 0) + q);
      g.counted += Math.max(1, Math.ceil(q - 0.01));
    } else {
      // "2 cups rice", "salt to taste": start at one package; adjust on the list.
      if (p.qty != null) g.byUnit.set(p.unit, (g.byUnit.get(p.unit) ?? 0) + p.qty * s.factor);
      g.measured = true;
    }
    if (!g.meals.some((m) => m.date === s.date)) g.meals.push({ title: s.mealTitle, date: s.date });
    groups.set(p.key, g);
  }
  return [...groups.entries()]
    .map(([key, g]) => ({
      key,
      name: g.name,
      amounts: [...g.byUnit.entries()].map(([u, q]) => (u ? formatAmount(q, u) : String(Math.ceil(q - 0.01)))),
      packages: Math.max(1, g.counted),
      meals: g.meals,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
