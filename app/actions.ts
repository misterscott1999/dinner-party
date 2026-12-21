"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAuth, requirePerson, setPersonCookie, signOut, tryLogin } from "@/lib/auth";
import {
  addReview, appendRecipeNote, createRecipe, deleteRecipe, findBySourceUrl, getPerson, getRecipe, listPeople, toggleMark,
  updatePerson, updateRecipe, type Bucket, type Kind, type RecipeInput,
} from "@/lib/data";
import { guessTags } from "@/lib/taxonomy";
import { importFromUrl, parseUrl, type RecipeDraft } from "@/lib/importer";
import { isIsoDate, planHref, today } from "@/lib/format";
import { ClaudeError, claudeReady, type ClaudeImage } from "@/lib/claude";
import { extractRecipe } from "@/lib/extract";
import { askCookHelp, type ChatTurn } from "@/lib/cookhelp";
import { SpoonacularError, getRecipeInfo } from "@/lib/spoonacular";
import { addSuggestion, buildCombos, moreLikeThis, skipSuggestion, startMoreLikeThis } from "@/lib/suggest";
import { backupNow } from "@/lib/backup";
import { PROTEINS, STARCHES, VEGGIES } from "@/lib/taxonomy";
import {
  addExtra, changeHeadcount, defaultHeadcount, getProduct, removeExtra, removeMeal, removeProduct, saveProduct, setHave, setInCart,
  markSent, moveMeal, setDinnerBought, setMeal, setQty, setSetting, undoSent,
} from "@/lib/plan";
import { walmartApiReady } from "@/lib/walmart-api";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => {
  const n = parseInt(str(f, k), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};
const lines = (f: FormData, k: string, stripNumbers = false) =>
  str(f, k)
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^[-•*▢☐]\s*/, ""))
    .map((l) => (stripNumbers ? l.replace(/^(step\s*)?\d+[.):]\s*/i, "") : l))
    .filter(Boolean);
const safeNext = (v: string) => (v.startsWith("/") && !v.startsWith("//") ? v : "/");

// ---------- Login & profiles ----------

export async function loginAction(_prev: { error?: string } | null, form: FormData) {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";
  const res = await tryLogin(str(form, "password"), ip);
  if (!res.ok) return { error: res.error };
  redirect("/who");
}

export async function choosePersonAction(form: FormData) {
  await requireAuth();
  const id = num(form, "personId");
  if (id && getPerson(id)) await setPersonCookie(id);
  redirect(safeNext(str(form, "next")));
}

export async function signOutAction() {
  await signOut();
  redirect("/login");
}

export async function savePeopleAction(form: FormData) {
  await requirePerson();
  for (const p of listPeople()) {
    const name = str(form, `name-${p.id}`).slice(0, 30);
    const emoji = str(form, `emoji-${p.id}`).slice(0, 8);
    if (name) updatePerson(p.id, name, emoji || p.emoji);
  }
  revalidatePath("/", "layout");
  redirect("/lists");
}

// ---------- Wish lists ----------

export async function toggleMarkAction(form: FormData) {
  const me = await requirePerson();
  const recipeId = num(form, "recipeId");
  const kind = str(form, "kind") === "fav" ? "fav" : "want";
  if (recipeId) toggleMark(me.id, recipeId, kind);
  revalidatePath("/", "layout");
}

// ---------- Recipes ----------

/** tone "good": Claude filled in the recipe, check it and save. "warn": the family needs to fill it in. */
export type ImportState = { message: string; partial: Partial<RecipeDraft>; tone?: "good" | "warn" } | null;

export async function importAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  const me = await requirePerson();
  const raw = str(form, "url");
  const u = parseUrl(raw);
  const existing = u ? findBySourceUrl(u.href) : undefined;
  if (existing) redirect(`/r/${existing}?already=1`);

  const res = await importFromUrl(raw);
  if (!res.ok && res.reason === "social" && res.caption && claudeReady()) {
    // Many recipe videos put the whole recipe in the caption: let Claude read it.
    try {
      const x = await extractRecipe({ text: res.caption, kind: "caption" });
      const partial = { ...res.partial, ...x.draft, title: x.draft.title || res.partial?.title, description: res.partial?.description ?? "" };
      if (x.found) return { tone: "good", message: "Claude read the recipe from the video’s caption. Check it over, fix anything, then tap Save.", partial };
      return {
        tone: "warn",
        message: "Saved the video link, but the caption doesn’t include the recipe. Try the “Photo” tab with a screenshot of the recipe, or type it in below.",
        partial: res.partial ?? {},
      };
    } catch (e) {
      if (!(e instanceof ClaudeError)) console.error("[claude] caption import failed:", e);
    }
  }
  if (!res.ok) return { tone: "warn", message: res.message, partial: res.partial ?? {} };

  const d = res.draft;
  const tags = guessTags([d.title, ...d.ingredients].join("\n"));
  const id = createRecipe({
    kind: "recipe",
    ...d,
    ...tags,
    projectMeal: (d.minutes ?? 0) >= 75,
    addedBy: me.id,
    origin: "import",
  });
  revalidatePath("/", "layout");
  redirect(`/r/${id}?new=1`);
}

export async function saveRecipeAction(form: FormData) {
  const me = await requirePerson();
  const id = num(form, "id");
  const kind: Kind = str(form, "kind") === "combo" ? "combo" : "recipe";
  const title = str(form, "title");
  if (!title) redirect(id ? `/r/${id}/edit?error=title` : "/add?error=title");

  const ingredients = lines(form, "ingredients");
  const components = lines(form, "components");
  const guessed = guessTags([title, ...ingredients, ...components].join("\n"));
  const veggies = form.getAll("veggies").map(String).filter(Boolean);
  const input: RecipeInput = {
    kind,
    title,
    description: str(form, "description"),
    sourceUrl: parseUrl(str(form, "sourceUrl"))?.href ?? null,
    videoUrl: parseUrl(str(form, "videoUrl"))?.href ?? null,
    imageUrl: parseUrl(str(form, "imageUrl"))?.href ?? null,
    servings: num(form, "servings"),
    minutes: num(form, "minutes"),
    ingredients,
    steps: lines(form, "steps", true),
    components,
    how: str(form, "how"),
    protein: str(form, "protein") || (id ? "" : guessed.protein),
    starch: str(form, "starch") || (id ? "" : guessed.starch),
    veggies: veggies.length || id ? veggies : guessed.veggies,
    projectMeal: form.get("projectMeal") === "on",
    gfNote: str(form, "gfNote"),
  };

  let target = id;
  if (id && getRecipe(id)) {
    updateRecipe(id, input);
  } else {
    const origin = kind === "combo" ? "family" : input.sourceUrl || input.videoUrl ? "import" : "manual";
    target = createRecipe({ ...input, addedBy: me.id, origin });
    // A new family combo: ask Claude for 5 more like it, in the background (lands in the Suggested inbox).
    if (kind === "combo") {
      const newId = target;
      const job = startMoreLikeThis(newId);
      after(() => moreLikeThis(newId, job));
    }
  }
  revalidatePath("/", "layout");
  redirect(`/r/${target}`);
}

export async function deleteRecipeAction(form: FormData) {
  await requirePerson();
  const id = num(form, "id");
  const kind = id ? getRecipe(id)?.kind : undefined;
  if (id) deleteRecipe(id);
  revalidatePath("/", "layout");
  redirect(kind === "combo" ? "/combos" : "/recipes?view=box");
}

// ---------- After dinner ----------

export async function reviewAction(form: FormData) {
  const me = await requirePerson();
  const recipeId = num(form, "recipeId");
  const stars = Math.min(5, Math.max(1, num(form, "stars") ?? 0));
  const bucketRaw = str(form, "bucket");
  const bucket: Bucket = bucketRaw === "tweak" || bucketRaw === "never" ? bucketRaw : "repeat";
  const cookedOn = /^\d{4}-\d{2}-\d{2}$/.test(str(form, "cookedOn")) ? str(form, "cookedOn") : today();
  if (!recipeId || !getRecipe(recipeId) || !num(form, "stars")) redirect(recipeId ? `/review/${recipeId}?error=stars` : "/review");
  addReview({ recipeId, stars, bucket, note: str(form, "note").slice(0, 1000), personId: me.id, cookedOn });
  revalidatePath("/", "layout");
  redirect(`/r/${recipeId}?reviewed=1`);
}

// ---------- Planner ----------

export async function planMealAction(form: FormData) {
  await requirePerson();
  const date = str(form, "date");
  const recipeId = num(form, "recipeId");
  if (!isIsoDate(date) || !recipeId || !getRecipe(recipeId)) redirect("/plan");
  setMeal(date, recipeId, num(form, "headcount") ?? defaultHeadcount());
  revalidatePath("/", "layout");
  redirect(planHref(date));
}

export async function moveMealAction(form: FormData) {
  await requirePerson();
  const from = str(form, "from");
  const to = str(form, "to");
  if (!isIsoDate(from) || !isIsoDate(to)) redirect("/plan");
  moveMeal(from, to);
  revalidatePath("/", "layout");
  redirect(planHref(to));
}

export async function removeMealAction(form: FormData) {
  await requirePerson();
  const date = str(form, "date");
  if (isIsoDate(date)) removeMeal(date);
  revalidatePath("/", "layout");
}

export async function headcountAction(form: FormData) {
  await requirePerson();
  const date = str(form, "date");
  const delta = Number(str(form, "delta"));
  if (isIsoDate(date) && (delta === 1 || delta === -1)) changeHeadcount(date, delta);
  revalidatePath("/", "layout");
}

// ---------- Shopping ----------

export async function toggleHaveAction(form: FormData) {
  await requirePerson();
  const week = str(form, "week");
  const key = str(form, "key");
  if (isIsoDate(week) && key) setHave(week, key, str(form, "have") === "1");
  revalidatePath("/shop");
}

export async function qtyAction(form: FormData) {
  await requirePerson();
  const week = str(form, "week");
  const key = str(form, "key");
  const qty = Number(str(form, "qty"));
  if (isIsoDate(week) && key && Number.isFinite(qty)) setQty(week, key, qty);
  revalidatePath("/shop");
}

/** Remember the Walmart item picked in the app for an ingredient. */
export async function pickProductAction(form: FormData) {
  await requirePerson();
  const key = str(form, "key");
  const week = str(form, "week");
  const itemId = str(form, "itemId");
  const image = str(form, "image");
  if (key && /^\d{5,15}$/.test(itemId)) {
    saveProduct(key, {
      itemId,
      label: str(form, "label").slice(0, 160) || key,
      size: str(form, "size").slice(0, 40),
      // Only Walmart's own image server.
      image: /^https:\/\/i\d*\.walmartimages\.com\//.test(image) ? image : "",
    });
  }
  revalidatePath("/shop");
  redirect(isIsoDate(week) ? `/shop?week=${week}#${encodeURIComponent(key)}` : "/shop");
}

export async function forgetProductAction(form: FormData) {
  await requirePerson();
  const key = str(form, "key");
  if (key) removeProduct(key);
  revalidatePath("/shop", "layout");
}

/** Add something that isn't for a dinner. With the Walmart API, go straight to picking it unless it's been picked before. */
export async function addExtraAction(form: FormData) {
  const me = await requirePerson();
  const name = str(form, "name").replace(/\s+/g, " ").trim().slice(0, 80);
  const week = isIsoDate(str(form, "week")) ? str(form, "week") : today();
  if (!name) redirect(`/shop?week=${week}#extras`);
  const key = addExtra(name, me.id);
  revalidatePath("/shop");
  if (walmartApiReady() && !getProduct(key)) {
    redirect(`/shop/pick?${new URLSearchParams({ key, week, name, q: name }).toString()}`);
  }
  redirect(`/shop?week=${week}#extras`);
}

export async function removeExtraAction(form: FormData) {
  await requirePerson();
  const id = num(form, "id");
  if (id) removeExtra(id);
  revalidatePath("/shop");
}

export async function inCartAction(form: FormData) {
  await requirePerson();
  const week = str(form, "week");
  const key = str(form, "key");
  if (isIsoDate(week) && key) setInCart(week, key, str(form, "inCart") === "1");
  revalidatePath("/shop");
}

export async function backupNowAction() {
  await requirePerson();
  backupNow();
  redirect("/family?backup=1#backups");
}

export async function saveSettingsAction(form: FormData) {
  await requirePerson();
  const storeId = str(form, "storeId").replace(/\D/g, "");
  if (storeId) setSetting("walmart_store_id", storeId);
  const storeName = str(form, "storeName").slice(0, 120);
  if (storeName) setSetting("walmart_store_name", storeName);
  const hc = num(form, "defaultHeadcount");
  if (hc && hc <= 20) setSetting("default_headcount", String(hc));
  // Spoonacular key: blank keeps the saved one; "Remove" clears it.
  const spoon = str(form, "spoonacularKey");
  if (form.get("removeSpoonacular") === "on") setSetting("spoonacular_key", "");
  else if (/^[A-Za-z0-9]{20,64}$/.test(spoon)) setSetting("spoonacular_key", spoon);
  else if (spoon) redirect("/family?error=spoonacular");
  revalidatePath("/", "layout");
  redirect("/family?saved=1");
}

// ---------- Claude: combo ideas ----------

export type BuildState = { error: string } | null;

export async function buildComboAction(_prev: BuildState, form: FormData): Promise<BuildState> {
  const me = await requirePerson();
  const pick = (k: string, allowed: readonly string[]) => form.getAll(k).map(String).filter((v) => allowed.includes(v));
  const onHand = [...form.getAll("onHand").map(String), ...str(form, "onHandMore").split(",")]
    .map((v) => v.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 12);
  let batch: string;
  try {
    batch = await buildCombos(
      {
        onHand,
        protein: pick("protein", PROTEINS)[0] ?? "",
        starch: pick("starch", STARCHES)[0] ?? "",
        veggies: pick("veggies", VEGGIES).slice(0, 4),
        minutes: num(form, "minutes"),
        notes: str(form, "notes").slice(0, 200),
      },
      me.id,
    );
  } catch (e) {
    if (!(e instanceof ClaudeError)) console.error("[claude] build failed:", e);
    return { error: e instanceof ClaudeError ? e.message : "Something went wrong. Try again." };
  }
  redirect(`/combos/build?batch=${batch}`);
}

export async function addSuggestionAction(form: FormData) {
  const me = await requirePerson();
  const id = num(form, "id");
  const recipeId = id ? addSuggestion(id, me.id) : null;
  revalidatePath("/", "layout");
  if (recipeId && str(form, "open") === "1") redirect(`/r/${recipeId}?new=1`);
}

export async function skipSuggestionAction(form: FormData) {
  await requirePerson();
  const id = num(form, "id");
  if (id) skipSuggestion(id);
  revalidatePath("/", "layout");
}

// ---------- Claude: recipe from pasted text or screenshots ----------

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

export async function extractAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  await requirePerson();
  const pasted = str(form, "text").slice(0, 12000);
  const link = parseUrl(str(form, "link"))?.href ?? null;
  const images: ClaudeImage[] = [];
  for (const f of form.getAll("images")) {
    if (!(f instanceof File) || !f.size) continue;
    if (images.length >= 4) break;
    if (!(IMAGE_TYPES as readonly string[]).includes(f.type) || f.size > 5 * 1024 * 1024) {
      return { tone: "warn", message: "Screenshots need to be photos (JPG or PNG) under 5 MB.", partial: {} };
    }
    images.push({ mediaType: f.type as ClaudeImage["mediaType"], base64: Buffer.from(await f.arrayBuffer()).toString("base64") });
  }
  if (!pasted && !images.length) return { tone: "warn", message: "Paste some recipe text or add a screenshot first.", partial: {} };

  const isVideo = link ? /(^|\.)(tiktok\.com|instagram\.com|facebook\.com|fb\.watch|youtube\.com|youtu\.be)$/i.test(new URL(link).hostname) : false;
  const linkPart = link ? (isVideo ? { videoUrl: link } : { sourceUrl: link }) : {};
  try {
    const x = await extractRecipe({ text: pasted, images, kind: "paste" });
    if (!x.found) {
      return { tone: "warn", message: "Claude couldn’t find a recipe in that. Try a clearer screenshot, or type it in below.", partial: { ...linkPart } };
    }
    return { tone: "good", message: "Here’s what Claude read. Check it over, fix anything, then tap Save.", partial: { ...x.draft, ...linkPart } };
  } catch (e) {
    if (!(e instanceof ClaudeError)) console.error("[claude] extract failed:", e);
    return { tone: "warn", message: e instanceof ClaudeError ? e.message : "Something went wrong. Try again.", partial: { ...linkPart } };
  }
}

// ---------- Discover (Spoonacular) ----------

export type DiscoverSaveState = { error: string } | null;

export async function saveDiscoveredAction(_prev: DiscoverSaveState, form: FormData): Promise<DiscoverSaveState> {
  const me = await requirePerson();
  const spoonId = num(form, "spoonId");
  if (!spoonId) return { error: "Couldn’t tell which recipe that was." };
  let id: number;
  try {
    const r = await getRecipeInfo(spoonId);
    const source = parseUrl(r.sourceUrl)?.href ?? null;
    const existing = source ? findBySourceUrl(source) : undefined;
    if (existing) redirect(`/r/${existing}?already=1`);
    if (!r.ingredients.length && !r.steps.length) return { error: "That recipe came without ingredients or steps. Try another." };
    id = createRecipe({
      kind: "recipe",
      title: r.title,
      description: r.summary,
      sourceUrl: source,
      imageUrl: parseUrl(r.image)?.href ?? null,
      servings: r.servings,
      minutes: r.minutes,
      ingredients: r.ingredients,
      steps: r.steps,
      ...guessTags([r.title, ...r.ingredients].join("\n")),
      projectMeal: (r.minutes ?? 0) >= 75,
      addedBy: me.id,
      origin: "discover",
    });
  } catch (e) {
    if (e instanceof SpoonacularError) return { error: e.message };
    throw e; // includes Next's redirect
  }
  revalidatePath("/", "layout");
  redirect(`/r/${id}?new=1`);
}

// ---------- Cook Mode: ask Claude ----------

export type CookChatResult = { answer: string } | { error: string };

/** A question about the recipe being cooked. The recipe itself is looked up here by id. */
export async function askCookAction(input: { recipeId: number; count: number; step: number; turns: ChatTurn[] }): Promise<CookChatResult> {
  await requirePerson();
  const turns = (Array.isArray(input?.turns) ? input.turns : [])
    .filter((t) => t && (t.role === "you" || t.role === "claude") && typeof t.text === "string" && t.text.trim())
    .map((t) => ({ role: t.role, text: t.text.trim().slice(0, 1500) }))
    .slice(-12);
  if (!turns.length || turns[turns.length - 1].role !== "you") return { error: "Type a question first." };
  if (!claudeReady()) return { error: "Claude isn't set up on the home computer." };
  try {
    return { answer: await askCookHelp(Number(input.recipeId), Number(input.count), Number(input.step), turns) };
  } catch (e) {
    if (!(e instanceof ClaudeError)) console.error("[claude] cook help failed:", e);
    return { error: e instanceof ClaudeError ? e.message : "Something went wrong. Try again." };
  }
}

/** Keep one of Claude's answers in the recipe's Notes, for next time. */
export async function saveCookNoteAction(input: { recipeId: number; text: string }): Promise<{ ok: boolean }> {
  const me = await requirePerson();
  const id = Number(input?.recipeId);
  const note = typeof input?.text === "string" ? input.text.trim().slice(0, 3000) : "";
  if (!note || !getRecipe(id)) return { ok: false };
  const day = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
  appendRecipeNote(id, `Tip from Claude (${day}, asked by ${me.name}):\n${note}`);
  revalidatePath(`/r/${id}`);
  return { ok: true };
}

// ---------- Shop: what's already bought ----------

/** "Already bought for this dinner" on the Shop page, or putting it back on the list. */
export async function dinnerBoughtAction(form: FormData) {
  await requirePerson();
  const week = str(form, "week");
  const date = str(form, "date");
  if (isIsoDate(week) && isIsoDate(date)) setDinnerBought(week, date, str(form, "bought") === "1");
  revalidatePath("/shop");
}

const keyList = (v: unknown) =>
  (Array.isArray(v) ? v : []).filter((k): k is string => typeof k === "string" && k.length > 0 && k.length <= 120).slice(0, 200);

/** The cart link was opened or shared: what was in it leaves the list. Returns a stamp for undo. */
export async function sentToCartAction(input: { week: string; keys: string[] }): Promise<{ at: string } | { error: string }> {
  await requirePerson();
  if (!isIsoDate(input?.week)) return { error: "bad week" };
  const at = markSent(input.week, keyList(input.keys));
  return { at };
}

export async function undoSentAction(input: { week: string; keys: string[]; at: string }) {
  await requirePerson();
  if (isIsoDate(input?.week) && typeof input.at === "string") undoSent(input.week, keyList(input.keys), input.at);
}
