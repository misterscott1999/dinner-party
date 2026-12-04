import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerson } from "@/lib/auth";
import { getRecipe } from "@/lib/data";
import { addDays, dayLabel, isIsoDate, today, weekStartOf } from "@/lib/format";
import { defaultHeadcount, weekDays } from "@/lib/plan";
import { planMealAction } from "@/app/actions";
import { Icon, ListGroup, backLink, listRow } from "@/components/ui";

// "Add to plan" from a recipe: pick the night.
export default async function AddToPlanPage({ searchParams }: { searchParams: Promise<{ recipe?: string; week?: string }> }) {
  await requirePerson();
  const sp = await searchParams;
  const recipe = getRecipe(Number(sp.recipe));
  if (!recipe) notFound();
  const now = today();
  const start = isIsoDate(sp.week) && sp.week > weekStartOf(now) ? sp.week : now;
  const days = [...weekDays(weekStartOf(start)), ...weekDays(addDays(weekStartOf(start), 7))].filter((d) => d.date >= now).slice(0, 10);

  return (
    <main>
      <Link href={`/r/${recipe.id}`} className={`${backLink} max-w-full`}><Icon name="arrow_back" size={20} /> <span className="truncate">{recipe.title}</span></Link>
      <h1 className="mt-1 type-headline-m text-on-surface">Which night?</h1>
      <p className="mt-1 type-body-l text-on-surface-variant">{recipe.title}</p>
      <ListGroup className="mt-4">
        {days.map(({ date, meal }) => {
          const d = dayLabel(date);
          return (
            <form key={date} action={planMealAction}>
                <input type="hidden" name="date" value={date} />
                <input type="hidden" name="recipeId" value={recipe.id} />
                <input type="hidden" name="headcount" value={meal?.headcount ?? defaultHeadcount()} />
                <button className={`state-layer w-full text-left ${listRow}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block type-title-m text-on-surface">{d.weekday}{date === now ? " (tonight)" : ""}</span>
                    <span className="type-body-m text-on-surface-variant">{d.short}{meal ? ` · replaces ${meal.recipe.title}` : ""}</span>
                  </span>
                  <span className="flex items-center type-label-l text-primary">{meal ? "Swap" : "Plan"} <Icon name="chevron_right" size={20} /></span>
                </button>
              </form>
          );
        })}
      </ListGroup>
    </main>
  );
}
