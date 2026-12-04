import Link from "next/link";
import { PROTEINS } from "@/lib/taxonomy";
import { SpoonacularError, searchRecipes, spoonacularReady, type FoundRecipe } from "@/lib/spoonacular";
import DiscoverSave from "./DiscoverSave";
import { LinkSpinner } from "./Pending";
import { ChipRow, Empty, Icon, ListGroup, Notice, btnGhost, card, chipCls, listItem, textLink } from "./ui";

export type DiscoverParams = { q?: string; protein?: string; quick?: string; gf?: string; page?: string };

/** The Discover tab on the Recipes page: Spoonacular results, each opening a preview with Save. */
export default async function DiscoverResults({ params }: { params: DiscoverParams }) {
  const q = (params.q ?? "").slice(0, 80);
  const protein = (PROTEINS as readonly string[]).includes(params.protein ?? "") ? params.protein! : "";
  const quick = params.quick === "1";
  const gf = params.gf === "ok";
  const page = Math.max(0, Math.min(20, Number(params.page) || 0));

  const href = (change: Record<string, string | number>) => {
    const p = new URLSearchParams({ view: "discover" });
    const merged: Record<string, string | number> = { q, protein, quick: quick ? "1" : "", gf: gf ? "ok" : "", page: 0, ...change };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, String(v));
    return `/recipes?${p.toString()}`;
  };
  const here = href({ page });

  if (!spoonacularReady()) {
    return (
      <div className={`${card} mt-3 space-y-3`}>
        <p className="type-title-m text-on-surface">Discover needs a free Spoonacular key.</p>
        <ol className="list-decimal space-y-1 pl-5 type-body-m text-on-surface">
          <li>Sign up free at <a href="https://spoonacular.com/food-api/console#Dashboard" target="_blank" rel="noreferrer" className={textLink}>spoonacular.com</a></li>
          <li>Copy the API key from your Spoonacular profile.</li>
          <li>Paste it in <Link href="/family#discover" className={textLink}>Family &amp; settings</Link>.</li>
        </ol>
      </div>
    );
  }

  let results: FoundRecipe[] = [];
  let total = 0;
  let error = "";
  try {
    ({ results, total } = await searchRecipes({ q, protein, quick, gf, offset: page * 12 }));
  } catch (e) {
    if (!(e instanceof SpoonacularError)) throw e;
    error = e.message;
  }

  const chip = (on: boolean, to: string, text: string) => (
    <Link key={text} href={to} scroll={false} aria-current={on ? "true" : undefined} className={`${chipCls(on)} capitalize`}>
      {on && <Icon name="check" size={18} />}{text} <LinkSpinner className="h-3 w-3" />
    </Link>
  );

  return (
    <div>
      <div className="mt-2">
        <ChipRow>
          {chip(quick, href({ quick: quick ? "" : "1" }), "30 min or less")}
          {chip(gf, href({ gf: gf ? "" : "ok" }), "Gluten-free")}
        </ChipRow>
        <ChipRow>
          {PROTEINS.filter((p) => p !== "deli").map((p) => chip(protein === p, href({ protein: protein === p ? "" : p }), p))}
        </ChipRow>
      </div>

      {error ? (
        <Notice tone="warn" className="mt-3">{error}</Notice>
      ) : results.length === 0 ? (
        <div className="mt-3"><Empty icon="search">No recipes found. Try fewer filters.</Empty></div>
      ) : (
        <ListGroup className="mt-3">
          {results.map((r) => (
            <div key={r.id} className={`${listItem} items-center gap-3`}>
              <Link href={`/recipes/discover/${r.id}?back=${encodeURIComponent(here)}`} className="flex min-w-0 flex-1 items-center gap-4" aria-label={`Look at ${r.title}`}>
                {r.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.image} alt="" className="h-16 w-16 shrink-0 rounded-sm object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-sm bg-secondary-container text-on-secondary-container"><Icon name="restaurant" /></div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 type-title-m text-on-surface">{r.title}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 type-body-m text-on-surface-variant">
                    {r.minutes && <span className="inline-flex items-center gap-0.5"><Icon name="timer" size={16} />{r.minutes} min</span>}
                    {r.servings && <span>· serves {r.servings}</span>}
                    {r.glutenFree && <span className="inline-flex h-6 items-center gap-1 rounded-sm bg-gf-ok-container px-2 type-label-m text-on-gf-ok-container"><Icon name="check_circle" size={16} fill /> GF</span>}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 type-label-m text-primary">See the recipe <LinkSpinner className="h-3 w-3" /></p>
                </div>
              </Link>
              <DiscoverSave spoonId={r.id} />
            </div>
          ))}
        </ListGroup>
      )}

      {results.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-2">
          {page > 0 ? <Link href={href({ page: page - 1 })} className={btnGhost}><Icon name="chevron_left" size={18} /> Back <LinkSpinner /></Link> : <span />}
          {(page + 1) * 12 < total || (!q && !protein) ? <Link href={href({ page: page + 1 })} className={btnGhost}>More <Icon name="chevron_right" size={18} /> <LinkSpinner /></Link> : <span />}
        </div>
      )}
      <p className="mt-6 text-center type-body-s text-on-surface-variant">Recipes from Spoonacular. Saving keeps a link to the original site.</p>
    </div>
  );
}
