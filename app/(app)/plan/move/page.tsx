import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePerson } from "@/lib/auth";
import { addDays, dayLabel, isIsoDate, planHref, today } from "@/lib/format";
import { mealOn, weekDays } from "@/lib/plan";
import { moveMealAction } from "@/app/actions";
import { Icon, ListGroup, RecipeThumb, backLink, listRow } from "@/components/ui";

// Didn't make it tonight? Move a dinner to another night. A night that already has one swaps with it.
export default async function MoveMealPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requirePerson();
  const { date } = await searchParams;
  if (!isIsoDate(date)) redirect("/plan");
  const meal = mealOn(date);
  if (!meal) redirect(planHref(date));
  const now = today();
  // The next two weeks, starting tonight.
  const days = [...weekDays(now), ...weekDays(addDays(now, 7))].filter((d) => d.date !== date);
  const from = dayLabel(date);
  const dayName = (d: string) => (d === now ? "Tonight" : d === addDays(now, 1) ? "Tomorrow" : dayLabel(d).weekday);

  return (
    <main>
      <Link href={planHref(date)} className={backLink}><Icon name="arrow_back" size={20} /> Plan</Link>
      <h1 className="mt-1 type-headline-m text-on-surface">Move to which night?</h1>
      <div className="mt-3 flex items-center gap-3">
        <RecipeThumb recipe={meal.recipe} size={48} />
        <p className="min-w-0 flex-1">
          <span className="block type-title-m text-on-surface">{meal.recipe.title}</span>
          <span className="type-body-m text-on-surface-variant">Now {date === now ? "tonight" : `${from.weekday}, ${from.short}`} · for {meal.headcount}</span>
        </p>
      </div>
      <ListGroup className="mt-4">
        {days.map(({ date: to, meal: there }) => (
          <form key={to} action={moveMealAction}>
            <input type="hidden" name="from" value={date} />
            <input type="hidden" name="to" value={to} />
            <button className={`state-layer w-full text-left ${listRow}`}>
              <span className="min-w-0 flex-1">
                <span className="block type-title-m text-on-surface">{dayName(to)}</span>
                <span className="block type-body-m text-on-surface-variant">
                  {dayName(to) !== dayLabel(to).weekday ? `${dayLabel(to).weekday.slice(0, 3)}, ` : ""}{dayLabel(to).short}
                </span>
                {there && <span className="mt-0.5 block type-body-m text-on-surface-variant">Swaps with {there.recipe.title}</span>}
              </span>
              <span className="flex items-center type-label-l text-primary">{there ? "Swap" : "Move"} <Icon name="chevron_right" size={20} /></span>
            </button>
          </form>
        ))}
      </ListGroup>
    </main>
  );
}
