import Link from "next/link";
import { listPeople, listRecipes, type Bucket, type Kind } from "@/lib/data";
import type { IconName } from "@/lib/icons";
import { PROTEINS, STARCHES, VEGGIES } from "@/lib/taxonomy";
import { SearchBox } from "./Pending";
import { ChipRow, Empty, FilterChip, ListGroup, RecipeCard, btnText, textLink } from "./ui";

export type BrowseParams = Record<string, string | undefined>;

export const FILTER_KEYS = ["q", "protein", "starch", "veg", "quick", "project", "bucket", "gf"] as const;

export default function Browse({ kind, params, basePath, showSearch = true, discoverHref, baseQuery = {} }: {
  kind: Kind;
  params: BrowseParams;
  basePath: string;
  /** The Recipes page draws its own search box above its tabs. */
  showSearch?: boolean;
  /** Offered when nothing in the box matches. */
  discoverHref?: string;
  /** Extra query kept on every filter link (e.g. view=box on the Recipes page). */
  baseQuery?: Record<string, string>;
}) {
  const people = listPeople();
  const recipes = listRecipes({
    kind,
    q: params.q,
    protein: params.protein,
    starch: params.starch,
    veg: params.veg,
    quick: params.quick === "1",
    project: params.project === "1",
    bucket: params.bucket as Bucket | "new" | undefined,
    gf: params.gf === "ok" ? "ok" : undefined,
  });

  const href = (key: string, value: string) => {
    const next = new URLSearchParams(baseQuery);
    for (const k of FILTER_KEYS) if (params[k]) next.set(k, params[k]!);
    if (params[key] === value) next.delete(key);
    else next.set(key, value);
    const s = next.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const chip = (key: string, value: string, text: string, icon?: IconName) => (
    <FilterChip key={key + value} href={href(key, value)} on={params[key] === value} icon={icon}>{text}</FilterChip>
  );
  const active = FILTER_KEYS.some((k) => params[k]);
  // The search bar keeps the other filters.
  const keep: Record<string, string> = { ...baseQuery };
  for (const k of FILTER_KEYS) if (k !== "q" && params[k]) keep[k] = params[k]!;

  return (
    <div>
      {showSearch && (
        <SearchBox key={params.q ?? ""} path={basePath} params={keep} name="q" value={params.q ?? ""}
          placeholder={kind === "combo" ? "Search shortcut suppers (potstickers…)" : "Search recipes or ingredients"} />
      )}

      <div className="mt-2">
        <ChipRow>
          {chip("quick", "1", "30 min or less", "timer")}
          {kind === "recipe" && chip("project", "1", "Chef meal", "skillet")}
          {chip("bucket", "repeat", "Repeat", "replay")}
          {chip("bucket", "tweak", "Tweak", "build")}
          {chip("bucket", "new", "Not tried yet", "auto_awesome")}
          {chip("gf", "ok", "GF as written", "check_circle")}
        </ChipRow>
        <ChipRow>{PROTEINS.map((p) => chip("protein", p, p))}</ChipRow>
        <ChipRow>{STARCHES.map((s) => chip("starch", s, s))}</ChipRow>
        <ChipRow>{VEGGIES.map((v) => chip("veg", v, v))}</ChipRow>
      </div>

      <div className="mt-1 mb-1 flex min-h-10 items-center justify-between type-label-l text-on-surface-variant">
        <span>{recipes.length} {kind === "combo" ? "shortcut suppers" : "recipes"}</span>
        {active && (
          <Link href={Object.keys(baseQuery).length ? `${basePath}?${new URLSearchParams(baseQuery)}` : basePath} className={`${btnText} -mr-3`}>
            Clear filters
          </Link>
        )}
      </div>

      <ListGroup>
        {recipes.map((r) => <RecipeCard key={r.id} recipe={r} people={people} />)}
      </ListGroup>
      {recipes.length === 0 && (
        <Empty icon={kind === "combo" ? "bolt" : "menu_book"}>
          {active ? "Nothing matches those filters." : kind === "recipe" ? "No recipes yet. Tap Import to add your first one." : "No shortcut suppers yet."}
          {discoverHref && <> <Link href={discoverHref} className={textLink}>Look in Discover</Link></>}
        </Empty>
      )}
    </div>
  );
}
