// Spoonacular recipe search for Discover. Server-only. Free plan: 150 points a day, so searches are cached.
// The API key is saved in Family & settings (settings table, key "spoonacular_key").
import { getSetting } from "./plan";
import { clean } from "./importer";

const BASE = "https://api.spoonacular.com";

export const spoonacularKey = () => getSetting("spoonacular_key").trim();
export const spoonacularReady = () => spoonacularKey().length > 0;

export type FoundRecipe = {
  id: number;
  title: string;
  image: string;
  minutes: number | null;
  servings: number | null;
  glutenFree: boolean;
  sourceUrl: string;
  sourceName: string;
};

export type FullRecipe = FoundRecipe & { ingredients: string[]; steps: string[]; summary: string };

type Raw = Record<string, unknown>;

const cache = new Map<string, { until: number; data: unknown }>();

export class SpoonacularError extends Error {}

async function getJson<T>(path: string, params: Record<string, string>, ttlMs: number): Promise<T> {
  const key = spoonacularKey();
  if (!key) throw new SpoonacularError("Discover isn’t set up yet.");
  const qs = new URLSearchParams(params).toString();
  const cacheKey = `${path}?${qs}`;
  const hit = cache.get(cacheKey);
  if (hit && hit.until > Date.now()) return hit.data as T;
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}?${qs}`, { headers: { "x-api-key": key, accept: "application/json" }, signal: AbortSignal.timeout(10000) });
  } catch {
    throw new SpoonacularError("Spoonacular didn’t answer. Try again in a minute.");
  }
  if (res.status === 401) throw new SpoonacularError("The Spoonacular key isn’t working. Check it in Family & settings.");
  if (res.status === 402) throw new SpoonacularError("We’ve used today’s free Spoonacular searches. They reset tomorrow.");
  if (!res.ok) {
    console.error(`[spoonacular] ${res.status} for ${path}`);
    throw new SpoonacularError("Spoonacular had a problem. Try again in a minute.");
  }
  const data = (await res.json()) as T;
  cache.set(cacheKey, { until: Date.now() + ttlMs, data });
  if (cache.size > 300) cache.delete(cache.keys().next().value!);
  return data;
}

const num = (v: unknown) => (typeof v === "number" && v > 0 ? Math.round(v) : null);

function toFound(r: Raw): FoundRecipe {
  return {
    id: Number(r.id),
    title: clean(r.title),
    image: typeof r.image === "string" ? r.image : "",
    minutes: num(r.readyInMinutes),
    servings: num(r.servings),
    glutenFree: r.glutenFree === true,
    sourceUrl: typeof r.sourceUrl === "string" ? r.sourceUrl : "",
    sourceName: clean(r.sourceName ?? r.creditsText ?? ""),
  };
}

export type DiscoverQuery = { q: string; protein: string; quick: boolean; gf: boolean; offset: number };

export async function searchRecipes(d: DiscoverQuery): Promise<{ results: FoundRecipe[]; total: number }> {
  const params: Record<string, string> = {
    type: "main course",
    addRecipeInformation: "true",
    instructionsRequired: "true",
    number: "12",
    offset: String(Math.max(0, Math.min(d.offset, 900))),
    sort: d.q || d.protein ? "popularity" : "random",
  };
  const words = [d.q, d.protein].filter(Boolean).join(" ").trim();
  if (words) params.query = words.slice(0, 80);
  if (d.quick) params.maxReadyTime = "30";
  if (d.gf) params.intolerances = "gluten";
  // Random picks change every call; cache them briefly so paging and saving stay consistent.
  const data = await getJson<{ results?: Raw[]; totalResults?: number }>("/recipes/complexSearch", params, words ? 6 * 3600_000 : 10 * 60_000);
  return { results: (data.results ?? []).map(toFound), total: Number(data.totalResults ?? 0) };
}

export async function getRecipeInfo(id: number): Promise<FullRecipe> {
  const r = await getJson<Raw>(`/recipes/${id}/information`, { includeNutrition: "false" }, 24 * 3600_000);
  const ingredients = Array.isArray(r.extendedIngredients)
    ? (r.extendedIngredients as Raw[]).map((i) => clean(i.original)).filter(Boolean)
    : [];
  const steps = Array.isArray(r.analyzedInstructions)
    ? (r.analyzedInstructions as Raw[]).flatMap((block) =>
        Array.isArray(block.steps) ? (block.steps as Raw[]).map((s) => clean(s.step)).filter(Boolean) : [],
      )
    : [];
  const summary = clean(String(r.summary ?? "").replace(/<[^>]+>/g, "")).split(/(?<=\.)\s/)[0] ?? "";
  return { ...toFound(r), ingredients, steps, summary: summary.slice(0, 300) };
}
