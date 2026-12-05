import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import { counts, listPeople, listRecipes, recentReviews, recentWishes, type Recipe } from "@/lib/data";
import { niceDate, today } from "@/lib/format";
import { mealOn } from "@/lib/plan";
import { Empty, Icon, ListGroup, RecipeCard, SectionTitle, Stars, btnTonal, listRow, textLink } from "@/components/ui";

export default async function Home() {
  const me = await requirePerson();
  const people = listPeople();
  const ideas = listRecipes({ kind: "combo", order: "random", limit: 3 }).filter((r) => r.lastBucket !== "never");
  const repeats = listRecipes({ bucket: "repeat", order: "random", limit: 4 });
  const wishes = recentWishes(6);
  const wishRecipes = new Map(listRecipes({ ids: [...new Set(wishes.map((w) => w.recipeId))] }).map((r) => [r.id, r]));
  const reviews = recentReviews(3);
  const recent = listRecipes({ kind: "recipe", order: "recent", limit: 3 });
  const c = counts();
  const tonight = mealOn(today());

  return (
    <main>
      <div className="mt-2">
        <h1 className="type-headline-m text-on-surface">Hi {me.name} {me.emoji}</h1>
        <p className="type-body-m text-on-surface-variant">{c.recipes ?? 0} recipes · {c.combos ?? 0} shortcut suppers</p>
      </div>

      {/* Tonight: the gold card */}
      {tonight ? (
        <div className="mt-5 flex items-center gap-2 rounded-xl bg-tertiary-fixed p-2 text-on-tertiary-fixed">
          <Link href={`/r/${tonight.recipe.id}`} className="state-layer min-w-0 flex-1 rounded-lg p-3">
            <span className="flex items-center gap-1.5 type-label-l"><Icon name="celebration" size={18} fill /> Tonight · {tonight.headcount} at the table</span>
            <span className="mt-1 block type-headline-s">{tonight.recipe.title}</span>
          </Link>
          <Link
            href={`/cook/${tonight.recipe.id}?for=${tonight.headcount}`}
            className="state-layer flex h-20 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-lg bg-on-tertiary-fixed type-label-l text-tertiary-fixed"
          >
            <Icon name="cooking" size={28} /> Cook
          </Link>
        </div>
      ) : (
        <Link href="/plan" className="state-layer mt-5 flex items-center gap-4 rounded-xl bg-surface-container-high p-5 text-on-surface">
          <span className="flex-1">
            <span className="block type-title-m">Nothing planned tonight</span>
            <span className="type-body-m text-on-surface-variant">Plan the week</span>
          </span>
          <Icon name="calendar_month" size={32} className="text-on-surface-variant" />
        </Link>
      )}

      <Link href={tonight ? `/review/${tonight.recipe.id}` : "/review"} className="state-layer mt-2 flex items-center gap-4 rounded-xl bg-primary p-5 text-on-primary">
        <span className="flex-1">
          <span className="block type-title-l">How was dinner?</span>
          <span className="type-body-m opacity-85">Rate it in 10 seconds</span>
        </span>
        <Icon name="star" fill size={36} />
      </Link>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link href="/add" className={btnTonal}><Icon name="add" size={20} /> Add a recipe</Link>
        <Link href="/add?tab=combo" className={btnTonal}><Icon name="bolt" size={20} /> Add a shortcut</Link>
      </div>

      <SectionTitle href="/combos" linkText="All shortcuts">Easy dinner ideas</SectionTitle>
      <ListGroup>
        {ideas.map((r) => <RecipeCard key={r.id} recipe={r} people={people} />)}
      </ListGroup>
      <div className="mt-1 flex justify-center">
        <Link href="/" className="state-layer inline-flex h-10 items-center gap-2 rounded-full px-3 type-label-l text-primary"><Icon name="refresh" size={18} /> Shuffle ideas</Link>
      </div>

      <SectionTitle href="/lists" linkText="All lists">On the wish lists</SectionTitle>
      <ListGroup>
        {wishes.map((w, i) => {
          const r = wishRecipes.get(w.recipeId) as Recipe | undefined;
          const p = people.find((x) => x.id === w.personId);
          if (!r || !p) return null;
          return <RecipeCard key={i} recipe={r} people={people} overline={<>{p.emoji} {p.name} wants to try</>} />;
        })}
      </ListGroup>
      {wishes.length === 0 && <Empty icon="favorite">Tap <b>Want to try</b> on anything that looks good.</Empty>}

      {repeats.length > 0 && (
        <>
          <SectionTitle href="/recipes?bucket=repeat" linkText="See all">Family repeats</SectionTitle>
          <ListGroup>{repeats.map((r) => <RecipeCard key={r.id} recipe={r} people={people} />)}</ListGroup>
        </>
      )}

      {reviews.length > 0 && (
        <>
          <SectionTitle>Lately</SectionTitle>
          <ListGroup>
            {reviews.map((rv) => (
              <Link key={rv.id} href={`/r/${rv.recipeId}`} className={`state-layer ${listRow}`}>
                <span className="min-w-0 flex-1">
                  <span className="block type-title-m text-on-surface">{rv.recipeTitle}</span>
                  <span className="line-clamp-1 type-body-m text-on-surface-variant">{niceDate(rv.cookedOn)}{rv.note ? ` · ${rv.note}` : ""}</span>
                </span>
                <Stars n={rv.stars} />
              </Link>
            ))}
          </ListGroup>
        </>
      )}

      <SectionTitle href="/recipes?view=box" linkText="All recipes">Recently added</SectionTitle>
      <ListGroup>
        {recent.map((r) => <RecipeCard key={r.id} recipe={r} people={people} />)}
      </ListGroup>
      {recent.length === 0 && (
        <Empty icon="menu_book">
          No recipes yet. <Link href="/add" className={textLink}>Import one from a link</Link>, or browse the shortcut suppers.
        </Empty>
      )}
    </main>
  );
}
