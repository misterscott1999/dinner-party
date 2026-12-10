import { db } from "./db";
import { analyzeGluten, type GfFlag, type GfStatus } from "./gluten";

export type Person = { id: number; name: string; emoji: string; color: string };
export type Bucket = "repeat" | "tweak" | "never";
export type Kind = "recipe" | "combo";

export type Recipe = {
  id: number;
  kind: Kind;
  title: string;
  description: string;
  sourceUrl: string | null;
  videoUrl: string | null;
  imageUrl: string | null;
  servings: number | null;
  minutes: number | null;
  ingredients: string[];
  steps: string[];
  components: string[];
  how: string;
  protein: string;
  starch: string;
  veggies: string[];
  projectMeal: boolean;
  gfStatus: GfStatus;
  gfFlags: GfFlag[];
  gfNote: string;
  addedBy: number | null;
  origin: string;
  createdAt: string;
  // Derived
  lastBucket: Bucket | null;
  lastStars: number | null;
  lastNote: string;
  lastCooked: string | null;
  reviewCount: number;
  wantBy: number[];
  favBy: number[];
};

export type Review = {
  id: number;
  recipeId: number;
  stars: number;
  bucket: Bucket;
  note: string;
  personId: number | null;
  cookedOn: string;
  recipeTitle?: string;
};

type Row = Record<string, unknown>;
const json = <T,>(v: unknown, fallback: T): T => {
  try {
    return v ? (JSON.parse(String(v)) as T) : fallback;
  } catch {
    return fallback;
  }
};

// ---------- People ----------

export function listPeople(): Person[] {
  return db().prepare("SELECT id, name, emoji, color FROM people ORDER BY sort, id").all() as Person[];
}

export function getPerson(id: number): Person | undefined {
  return db().prepare("SELECT id, name, emoji, color FROM people WHERE id = ?").get(id) as Person | undefined;
}

export function updatePerson(id: number, name: string, emoji: string) {
  db().prepare("UPDATE people SET name = ?, emoji = ? WHERE id = ?").run(name, emoji, id);
}

// ---------- Recipes ----------

const RECIPE_SELECT = `
  SELECT r.*,
    lr.bucket AS last_bucket, lr.stars AS last_stars, lr.note AS last_note, lr.cooked_on AS last_cooked,
    (SELECT COUNT(*) FROM reviews WHERE recipe_id = r.id) AS review_count
  FROM recipes r
  LEFT JOIN reviews lr ON lr.id = (
    SELECT id FROM reviews WHERE recipe_id = r.id ORDER BY cooked_on DESC, id DESC LIMIT 1
  )`;

function marksFor(ids: number[]) {
  const want = new Map<number, number[]>();
  const fav = new Map<number, number[]>();
  if (!ids.length) return { want, fav };
  const rows = db()
    .prepare(`SELECT person_id, recipe_id, kind FROM person_marks WHERE recipe_id IN (${ids.map(() => "?").join(",")}) ORDER BY created_at`)
    .all(...ids) as { person_id: number; recipe_id: number; kind: string }[];
  for (const m of rows) {
    const map = m.kind === "want" ? want : fav;
    map.set(m.recipe_id, [...(map.get(m.recipe_id) ?? []), m.person_id]);
  }
  return { want, fav };
}

function toRecipes(rows: Row[]): Recipe[] {
  const { want, fav } = marksFor(rows.map((r) => Number(r.id)));
  return rows.map((r) => ({
    id: Number(r.id),
    kind: r.kind as Kind,
    title: String(r.title),
    description: String(r.description ?? ""),
    sourceUrl: (r.source_url as string) ?? null,
    videoUrl: (r.video_url as string) ?? null,
    imageUrl: (r.image_url as string) ?? null,
    servings: r.servings == null ? null : Number(r.servings),
    minutes: r.minutes == null ? null : Number(r.minutes),
    ingredients: json(r.ingredients, []),
    steps: json(r.steps, []),
    components: json(r.components, []),
    how: String(r.how ?? ""),
    protein: String(r.protein ?? ""),
    starch: String(r.starch ?? ""),
    veggies: json(r.veggies, []),
    projectMeal: !!r.project_meal,
    gfStatus: r.gf_status as GfStatus,
    gfFlags: json(r.gf_flags, []),
    gfNote: String(r.gf_note ?? ""),
    addedBy: r.added_by == null ? null : Number(r.added_by),
    origin: String(r.origin),
    createdAt: String(r.created_at),
    lastBucket: (r.last_bucket as Bucket) ?? null,
    lastStars: r.last_stars == null ? null : Number(r.last_stars),
    lastNote: String(r.last_note ?? ""),
    lastCooked: (r.last_cooked as string) ?? null,
    reviewCount: Number(r.review_count ?? 0),
    wantBy: want.get(Number(r.id)) ?? [],
    favBy: fav.get(Number(r.id)) ?? [],
  }));
}

export type RecipeFilter = {
  kind?: Kind;
  q?: string;
  protein?: string;
  starch?: string;
  veg?: string;
  quick?: boolean;
  project?: boolean;
  bucket?: Bucket | "new";
  gf?: GfStatus;
  ids?: number[];
  limit?: number;
  order?: "title" | "recent" | "random";
};

export function listRecipes(f: RecipeFilter = {}): Recipe[] {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (f.kind) { where.push("r.kind = ?"); args.push(f.kind); }
  if (f.q) {
    where.push("(r.title LIKE ? OR r.ingredients LIKE ? OR r.components LIKE ? OR r.description LIKE ?)");
    const like = `%${f.q}%`;
    args.push(like, like, like, like);
  }
  if (f.protein) { where.push("r.protein = ?"); args.push(f.protein); }
  if (f.starch) { where.push("r.starch = ?"); args.push(f.starch); }
  if (f.veg) { where.push("r.veggies LIKE ?"); args.push(`%"${f.veg}"%`); }
  if (f.quick) where.push("r.minutes IS NOT NULL AND r.minutes <= 30");
  if (f.project) where.push("r.project_meal = 1");
  if (f.gf) { where.push("r.gf_status = ?"); args.push(f.gf); }
  if (f.bucket === "new") where.push("lr.id IS NULL");
  else if (f.bucket) { where.push("lr.bucket = ?"); args.push(f.bucket); }
  if (f.ids) {
    if (!f.ids.length) return [];
    where.push(`r.id IN (${f.ids.map(() => "?").join(",")})`);
    args.push(...f.ids);
  }
  const order =
    f.order === "random" ? "RANDOM()" : f.order === "recent" ? "r.created_at DESC, r.id DESC" : "r.title COLLATE NOCASE";
  const sql = `${RECIPE_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY ${order} ${f.limit ? `LIMIT ${Math.floor(f.limit)}` : ""}`;
  return toRecipes(db().prepare(sql).all(...args) as Row[]);
}

export function getRecipe(id: number): Recipe | undefined {
  return toRecipes(db().prepare(`${RECIPE_SELECT} WHERE r.id = ?`).all(id) as Row[])[0];
}

export type RecipeInput = {
  kind: Kind;
  title: string;
  description?: string;
  sourceUrl?: string | null;
  videoUrl?: string | null;
  imageUrl?: string | null;
  servings?: number | null;
  minutes?: number | null;
  ingredients?: string[];
  steps?: string[];
  components?: string[];
  how?: string;
  protein?: string;
  starch?: string;
  veggies?: string[];
  projectMeal?: boolean;
  gfNote?: string;
  addedBy?: number | null;
  origin?: string;
};

function recipeValues(r: RecipeInput) {
  const gf = analyzeGluten([r.title, ...(r.ingredients ?? []), ...(r.components ?? [])]);
  return [
    r.kind, r.title.trim(), r.description ?? "", r.sourceUrl ?? null, r.videoUrl ?? null, r.imageUrl ?? null,
    r.servings ?? null, r.minutes ?? null,
    JSON.stringify(r.ingredients ?? []), JSON.stringify(r.steps ?? []), JSON.stringify(r.components ?? []),
    r.how ?? "", r.protein ?? "", r.starch ?? "", JSON.stringify(r.veggies ?? []), r.projectMeal ? 1 : 0,
    gf.status, JSON.stringify(gf.flags), r.gfNote ?? "",
  ] as (string | number | null)[];
}

export function createRecipe(r: RecipeInput): number {
  const res = db()
    .prepare(`INSERT INTO recipes (kind, title, description, source_url, video_url, image_url, servings, minutes,
      ingredients, steps, components, how, protein, starch, veggies, project_meal, gf_status, gf_flags, gf_note,
      added_by, origin) VALUES (${Array(21).fill("?").join(",")})`)
    .run(...recipeValues(r), r.addedBy ?? null, r.origin ?? "manual");
  return Number(res.lastInsertRowid);
}

export function updateRecipe(id: number, r: RecipeInput) {
  db()
    .prepare(`UPDATE recipes SET kind=?, title=?, description=?, source_url=?, video_url=?, image_url=?, servings=?,
      minutes=?, ingredients=?, steps=?, components=?, how=?, protein=?, starch=?, veggies=?, project_meal=?,
      gf_status=?, gf_flags=?, gf_note=? WHERE id = ?`)
    .run(...recipeValues(r), id);
}

/** Add a paragraph to the end of a recipe's Notes. */
export function appendRecipeNote(id: number, note: string) {
  db()
    .prepare("UPDATE recipes SET description = CASE WHEN TRIM(description) = '' THEN ? ELSE description || char(10) || char(10) || ? END WHERE id = ?")
    .run(note, note, id);
}

export function deleteRecipe(id: number) {
  db().prepare("DELETE FROM recipes WHERE id = ?").run(id);
}

export function findBySourceUrl(url: string): number | undefined {
  const row = db().prepare("SELECT id FROM recipes WHERE source_url = ? OR video_url = ?").get(url, url) as { id: number } | undefined;
  return row?.id;
}

// ---------- Wish lists & favorites ----------

export function toggleMark(personId: number, recipeId: number, kind: "want" | "fav") {
  const d = db();
  const exists = d.prepare("SELECT 1 FROM person_marks WHERE person_id = ? AND recipe_id = ? AND kind = ?").get(personId, recipeId, kind);
  if (exists) d.prepare("DELETE FROM person_marks WHERE person_id = ? AND recipe_id = ? AND kind = ?").run(personId, recipeId, kind);
  else d.prepare("INSERT INTO person_marks (person_id, recipe_id, kind) VALUES (?, ?, ?)").run(personId, recipeId, kind);
}

export function markedIds(personId: number, kind: "want" | "fav"): number[] {
  return (db()
    .prepare("SELECT recipe_id FROM person_marks WHERE person_id = ? AND kind = ? ORDER BY created_at DESC")
    .all(personId, kind) as { recipe_id: number }[]).map((r) => r.recipe_id);
}

export function recentWishes(limit = 8): { personId: number; recipeId: number }[] {
  return (db()
    .prepare("SELECT person_id, recipe_id FROM person_marks WHERE kind = 'want' ORDER BY created_at DESC LIMIT ?")
    .all(limit) as { person_id: number; recipe_id: number }[]).map((r) => ({ personId: r.person_id, recipeId: r.recipe_id }));
}

// ---------- Reviews ----------

export function addReview(r: { recipeId: number; stars: number; bucket: Bucket; note: string; personId: number | null; cookedOn: string }) {
  db()
    .prepare("INSERT INTO reviews (recipe_id, stars, bucket, note, person_id, cooked_on) VALUES (?, ?, ?, ?, ?, ?)")
    .run(r.recipeId, r.stars, r.bucket, r.note, r.personId, r.cookedOn);
}

export function reviewsFor(recipeId: number): Review[] {
  return (db()
    .prepare("SELECT * FROM reviews WHERE recipe_id = ? ORDER BY cooked_on DESC, id DESC")
    .all(recipeId) as Row[]).map(toReview);
}

export function recentReviews(limit = 5): Review[] {
  return (db()
    .prepare(`SELECT rv.*, r.title AS recipe_title FROM reviews rv JOIN recipes r ON r.id = rv.recipe_id
      ORDER BY rv.cooked_on DESC, rv.id DESC LIMIT ?`)
    .all(limit) as Row[]).map(toReview);
}

function toReview(r: Row): Review {
  return {
    id: Number(r.id),
    recipeId: Number(r.recipe_id),
    stars: Number(r.stars),
    bucket: r.bucket as Bucket,
    note: String(r.note ?? ""),
    personId: r.person_id == null ? null : Number(r.person_id),
    cookedOn: String(r.cooked_on),
    recipeTitle: r.recipe_title ? String(r.recipe_title) : undefined,
  };
}

export function counts() {
  return db()
    .prepare("SELECT SUM(kind = 'recipe') AS recipes, SUM(kind = 'combo') AS combos FROM recipes")
    .get() as { recipes: number; combos: number };
}
