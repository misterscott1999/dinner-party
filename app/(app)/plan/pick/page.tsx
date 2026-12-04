import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePerson } from "@/lib/auth";
import { listPeople, listRecipes, markedIds, type Person, type Recipe } from "@/lib/data";
import { dayLabel, isIsoDate, weekStartOf } from "@/lib/format";
import { defaultHeadcount, mealOn } from "@/lib/plan";
import { planMealAction } from "@/app/actions";
import { Avatar, BucketBadge, GfBadge, Icon, ListGroup, RecipeThumb, backLink, btn, listItem } from "@/components/ui";
import type { IconName } from "@/lib/icons";

type Props = { searchParams: Promise<{ date?: string; q?: string }> };

export default async function PickPage({ searchParams }: Props) {
  await requirePerson();
  const { date, q } = await searchParams;
  if (!isIsoDate(date)) redirect("/plan");
  const d = dayLabel(date);
  const people = listPeople();
  const current = mealOn(date);
  const headcount = current?.headcount ?? defaultHeadcount();

  const notNever = (r: Recipe) => r.lastBucket !== "never";
  const wishIds = [...new Set(people.flatMap((p) => markedIds(p.id, "want")))];
  const sections: { title: string; icon?: IconName; recipes: Recipe[] }[] = q
    ? [{ title: `Results for “${q}”`, recipes: listRecipes({ q, limit: 40 }) }]
    : [
        { title: "From the wish lists", icon: "favorite", recipes: listRecipes({ ids: wishIds }).filter(notNever) },
        { title: "Family repeats", icon: "replay", recipes: listRecipes({ bucket: "repeat", order: "random", limit: 6 }) },
        { title: "Shortcut suppers", icon: "bolt", recipes: listRecipes({ kind: "combo", order: "random", limit: 6 }).filter(notNever) },
        { title: "Recipes we haven’t tried", icon: "auto_awesome", recipes: listRecipes({ kind: "recipe", bucket: "new", order: "random", limit: 6 }) },
        { title: "Chef meals", icon: "skillet", recipes: listRecipes({ project: true, order: "random", limit: 4 }).filter(notNever) },
      ];

  const row = (r: Recipe) => {
    const wanters = r.wantBy.map((id) => people.find((p) => p.id === id)).filter(Boolean) as Person[];
    return (
      <div key={r.id} className={`${listItem} items-center gap-3`}>
        <RecipeThumb recipe={r} size={48} />
        <div className="min-w-0 flex-1">
          <Link href={`/r/${r.id}`} className="type-title-m text-on-surface">{r.title}</Link>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <GfBadge status={r.gfStatus} short />
            <BucketBadge bucket={r.lastBucket} />
            {r.minutes && <span className="inline-flex items-center gap-0.5 type-label-m text-on-surface-variant"><Icon name="timer" size={16} />{r.minutes}m</span>}
            {wanters.map((w) => <Avatar key={w.id} person={w} size="sm" />)}
          </div>
        </div>
        <form action={planMealAction}>
          <input type="hidden" name="date" value={date} />
          <input type="hidden" name="recipeId" value={r.id} />
          <input type="hidden" name="headcount" value={headcount} />
          <button className={btn}>Plan</button>
        </form>
      </div>
    );
  };

  return (
    <main>
      <Link href={`/plan?week=${weekStartOf(date)}`} className={backLink}><Icon name="arrow_back" size={20} /> Week</Link>
      <h1 className="mt-1 type-headline-m text-on-surface">{d.weekday}’s dinner</h1>
      <p className="mt-1 type-body-m text-on-surface-variant">{d.short}{current ? ` · now: ${current.recipe.title}` : ""}</p>
      <form action="/plan/pick" role="search" className="mt-4 flex h-14 items-center gap-2 rounded-full bg-surface-container-high px-4 text-on-surface focus-within:ring-2 focus-within:ring-primary">
        <input type="hidden" name="date" value={date} />
        <Icon name="search" className="text-on-surface-variant" />
        <input name="q" type="search" defaultValue={q} placeholder="Search recipes and shortcut suppers" aria-label="Search" className="h-full min-w-0 flex-1 bg-transparent type-body-l outline-none placeholder:text-on-surface-variant" />
      </form>
      {sections.filter((s) => s.recipes.length).map((s) => (
        <section key={s.title} className="mt-6">
          <h2 className="mb-2 flex items-center gap-1.5 type-title-s text-on-surface-variant">{s.icon && <Icon name={s.icon} size={18} />}{s.title}</h2>
          <ListGroup>{s.recipes.map(row)}</ListGroup>
        </section>
      ))}
      {q && sections[0].recipes.length === 0 && <p className="mt-6 type-body-m text-on-surface-variant">Nothing found.</p>}
    </main>
  );
}
