// Turn a recipe page into a clean recipe: just the ingredients and steps, no ads.
// Most recipe sites embed schema.org/Recipe data as JSON-LD, which we read directly.

export type RecipeDraft = {
  title: string;
  description: string;
  sourceUrl: string;
  videoUrl: string | null;
  imageUrl: string | null;
  servings: number | null;
  minutes: number | null;
  ingredients: string[];
  steps: string[];
};

export type ImportResult =
  | { ok: true; draft: RecipeDraft }
  | {
      ok: false;
      reason: "social" | "no-recipe" | "fetch" | "bad-url";
      message: string;
      partial?: Partial<RecipeDraft>;
      /** For video links: the post's caption/description text, for Claude to read. */
      caption?: string;
    };

const SOCIAL = /(^|\.)(tiktok\.com|instagram\.com|facebook\.com|fb\.watch|youtube\.com|youtu\.be)$/i;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

function isPrivateHost(host: string) {
  return (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".localhost") ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.startsWith("[")
  );
}

export function parseUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.trim());
    if (!/^https?:$/.test(u.protocol) || isPrivateHost(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

async function fetchText(url: string, timeoutMs = 15000): Promise<string> {
  const res = await fetch(url, {
    headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,application/json", "accept-language": "en-US,en;q=0.9" },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`The site answered ${res.status}.`);
  return res.text();
}

export async function importFromUrl(raw: string): Promise<ImportResult> {
  const url = parseUrl(raw);
  if (!url) return { ok: false, reason: "bad-url", message: "That doesn't look like a web link." };

  if (SOCIAL.test(url.hostname)) return importSocial(url);

  let html: string;
  try {
    html = await fetchText(url.href);
  } catch (e) {
    const blocked = /\b(401|403|429)\b/.test((e as Error).message);
    return {
      ok: false,
      reason: "fetch",
      message: blocked
        ? "That site doesn't let apps read its recipes. Open it on your phone, copy the ingredients and steps, and paste them below."
        : `Couldn't open that page. ${(e as Error).message}`,
      partial: { sourceUrl: url.href },
    };
  }

  const recipe = findRecipeJsonLd(html);
  if (!recipe) {
    return {
      ok: false,
      reason: "no-recipe",
      message: "That page doesn't have recipe data we can read. Type or paste it in below.",
      partial: { sourceUrl: url.href, title: pageTitle(html) },
    };
  }
  const draft = toDraft(recipe, url.href);
  if (!draft.title || (!draft.ingredients.length && !draft.steps.length)) {
    return { ok: false, reason: "no-recipe", message: "Found a recipe but it was empty. Type or paste it in below.", partial: { ...draft } };
  }
  return { ok: true, draft };
}

// Video posts don't carry recipe data, but their caption often has the recipe. Collect it from public sources:
// TikTok's oEmbed (the caption), YouTube's oEmbed + the video description, or the page's description meta tag.
async function importSocial(url: URL): Promise<ImportResult> {
  const partial: Partial<RecipeDraft> = { videoUrl: url.href };
  const captions: string[] = [];
  let endpoint: string | null = null;
  if (/tiktok\.com$/i.test(url.hostname)) endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(url.href)}`;
  if (/youtube\.com$|youtu\.be$/i.test(url.hostname)) endpoint = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url.href)}`;
  if (endpoint) {
    try {
      const data = JSON.parse(await fetchText(endpoint, 10000)) as { title?: string; author_name?: string; thumbnail_url?: string };
      if (data.title) {
        partial.title = data.title.split(/[#\n]/)[0].trim().slice(0, 120) || "Video recipe";
        partial.description = `${data.title}${data.author_name ? `\n— ${data.author_name}` : ""}`;
        captions.push(data.title);
      }
      if (data.thumbnail_url) partial.imageUrl = data.thumbnail_url;
    } catch {
      // Caption not available from oEmbed.
    }
  }
  // The page itself: YouTube's full description, or Instagram/Facebook's description tag. Often refused; that's fine.
  try {
    const html = await fetchText(url.href, 10000);
    const yt = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
    if (yt) captions.push(JSON.parse(`"${yt[1]}"`) as string);
    else {
      const meta = metaContent(html, "og:description") ?? metaContent(html, "description");
      if (meta) captions.push(meta);
      if (!partial.imageUrl) partial.imageUrl = metaContent(html, "og:image") ?? null;
      if (!partial.title) partial.title = (metaContent(html, "og:title") ?? "").slice(0, 120) || undefined;
    }
  } catch {
    // Page not readable; use what we have.
  }
  const caption = [...new Set(captions.map((c) => c.trim()).filter(Boolean))].join("\n\n").slice(0, 12000);
  return {
    ok: false,
    reason: "social",
    message: "Saved the video link. Videos don't include recipe data, so type or paste the ingredients and steps below (the caption is in the notes if we could get it).",
    partial,
    caption: caption || undefined,
  };
}

function metaContent(html: string, name: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  const v = tag?.match(/content=(["'])([\s\S]*?)\1/i)?.[2];
  return v ? decodeEntities(v).trim() : null;
}

function decodeEntities(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

// ---------- JSON-LD parsing ----------

type Json = Record<string, unknown>;

function findRecipeJsonLd(html: string): Json | null {
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(re)) {
    let data: unknown;
    try {
      data = JSON.parse(m[1].trim());
    } catch {
      try {
        data = JSON.parse(m[1].trim().replace(/[\u0000-\u001f]+/g, " "));
      } catch {
        continue;
      }
    }
    const found = walk(data);
    if (found) return found;
  }
  return null;
}

function isRecipe(node: Json) {
  const t = node["@type"];
  return t === "Recipe" || (Array.isArray(t) && t.includes("Recipe"));
}

function walk(node: unknown, depth = 0): Json | null {
  if (!node || depth > 6) return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const f = walk(n, depth + 1);
      if (f) return f;
    }
    return null;
  }
  if (typeof node === "object") {
    const obj = node as Json;
    if (isRecipe(obj)) return obj;
    for (const key of ["@graph", "mainEntity", "mainEntityOfPage", "itemListElement"]) {
      const f = walk(obj[key], depth + 1);
      if (f) return f;
    }
  }
  return null;
}

function toDraft(r: Json, sourceUrl: string): RecipeDraft {
  return {
    title: clean(r.name),
    description: clean(r.description).slice(0, 500),
    sourceUrl,
    videoUrl: null,
    imageUrl: imageOf(r.image),
    servings: yieldOf(r.recipeYield),
    minutes: durationMinutes(r.totalTime) ?? sumMinutes(r.prepTime, r.cookTime),
    ingredients: asArray(r.recipeIngredient).map(clean).filter(Boolean),
    steps: instructions(r.recipeInstructions),
  };
}

function asArray(v: unknown): unknown[] {
  return v == null ? [] : Array.isArray(v) ? v : [v];
}

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", frac12: "½", frac14: "¼", frac34: "¾", deg: "°", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };

export function clean(v: unknown): string {
  if (v == null) return "";
  return String(v)
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z0-9]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

function instructions(v: unknown): string[] {
  const out: string[] = [];
  const visit = (n: unknown) => {
    if (n == null) return;
    if (typeof n === "string") {
      // Some sites put every step in one string.
      n.split(/\n+|(?<=\.)\s{2,}/).map(clean).filter(Boolean).forEach((s) => out.push(s));
      return;
    }
    if (Array.isArray(n)) return n.forEach(visit);
    if (typeof n === "object") {
      const o = n as Json;
      if (o.itemListElement) {
        const name = clean(o.name);
        if (name) out.push(`— ${name} —`);
        return visit(o.itemListElement);
      }
      const text = clean(o.text ?? o.name);
      if (text) out.push(text);
    }
  };
  visit(v);
  return out;
}

function imageOf(v: unknown): string | null {
  const first = asArray(v)[0];
  if (!first) return null;
  if (typeof first === "string") return first;
  if (typeof first === "object") return ((first as Json).url as string) ?? null;
  return null;
}

function yieldOf(v: unknown): number | null {
  for (const y of asArray(v)) {
    const m = String(y).match(/\d+/);
    if (m) return Number(m[0]);
  }
  return null;
}

export function durationMinutes(v: unknown): number | null {
  if (typeof v !== "string") return null;
  const m = v.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!m) return null;
  const mins = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  return mins > 0 ? mins : null;
}

function sumMinutes(a: unknown, b: unknown): number | null {
  const x = durationMinutes(a);
  const y = durationMinutes(b);
  return x == null && y == null ? null : (x ?? 0) + (y ?? 0);
}

function pageTitle(html: string): string {
  const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i);
  const t = og?.[1] ?? html.match(/<title[^>]*>([^<]+)/i)?.[1] ?? "";
  return clean(t).slice(0, 120);
}
