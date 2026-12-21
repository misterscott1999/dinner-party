import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import { listRecipes } from "@/lib/data";
import { addDays, dayLabel, isIsoDate, today, weekLabel } from "@/lib/format";
import { recentProjectMeal, weekDays } from "@/lib/plan";
import { headcountAction, removeMealAction } from "@/app/actions";
import { BucketBadge, Empty, GfBadge, Icon, ListGroup, RecipeThumb, btnBig, btnText, btnTextMuted, iconBtn, listItem, listRow } from "@/components/ui";

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  await requirePerson();
  const { week: w } = await searchParams;
  const now = today();
  // 7 days at a time, starting today unless ?week= picks another first day (arrows move 7 days).
  const week = isIsoDate(w) ? w : now;
  const isNow = week === now;
  const allPast = addDays(week, 6) < now;
  // Looking back: only the nights that had a dinner. Today onward: every night, so empty ones can be planned.
  const days = weekDays(week).filter((d) => d.meal || d.date >= now);
  const planned = days.filter((d) => d.meal);
  const needsProject = !allPast && !recentProjectMeal(week);
  const projectIdeas = needsProject ? listRecipes({ project: true, order: "random", limit: 2 }) : [];

  const stepper = "state-layer flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-high text-on-surface";

  return (
    <main>
      <div className="mt-2 mb-1 flex items-center justify-between">
        <Link href={`/plan?week=${addDays(week, -7)}`} className={`${iconBtn} -ml-3`} aria-label="Earlier 7 days"><Icon name="chevron_left" /></Link>
        <div className="text-center">
          <h1 className="type-headline-s text-on-surface">{isNow ? "Next 7 days" : allPast ? "Past dinners" : "Coming up"}</h1>
          <p className="type-body-m text-on-surface-variant">{weekLabel(week)}</p>
        </div>
        <Link href={`/plan?week=${addDays(week, 7)}`} className={`${iconBtn} -mr-3`} aria-label="Later 7 days"><Icon name="chevron_right" /></Link>
      </div>

      {isNow ? (
        <p className="mb-4 text-center type-body-m text-on-surface-variant">Tap a night to plan dinner. Guests scale the shopping.</p>
      ) : (
        <div className="mb-3 flex justify-center">
          <Link href="/plan" className={btnText}><Icon name="arrow_back" size={18} /> Back to the next 7 days</Link>
        </div>
      )}
      {days.length === 0 && <Empty icon="calendar_month">No dinners were planned these days.</Empty>}

      <ListGroup>
        {days.map(({ date, meal }) => {
          const d = dayLabel(date);
          const isToday = date === now;
          const past = date < now;
          const dayCls = `type-label-l ${isToday ? "text-primary" : "text-on-surface-variant"}`;
          const name = isToday ? "Tonight" : date === addDays(now, 1) ? "Tomorrow" : d.weekday;
          const dayText = <>{name} <span className="font-normal opacity-80">· {isToday || name === "Tomorrow" ? `${d.weekday.slice(0, 3)}, ` : ""}{d.short}</span></>;
          return meal ? (
            <div key={date} className={`${listItem} flex-col items-stretch gap-2 ${isToday ? "ring-2 ring-inset ring-primary" : ""}`}>
              <p className={dayCls}>{dayText}</p>
              <Link href={`/r/${meal.recipe.id}`} className="flex items-center gap-3">
                <RecipeThumb recipe={meal.recipe} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="block type-title-m text-on-surface">{meal.recipe.title}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <GfBadge status={meal.recipe.gfStatus} short />
                    <BucketBadge bucket={meal.recipe.lastBucket} />
                    {meal.recipe.minutes && <span className="inline-flex items-center gap-0.5 type-label-m text-on-surface-variant"><Icon name="timer" size={16} />{meal.recipe.minutes} min</span>}
                  </span>
                </span>
              </Link>
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 type-label-l text-on-surface-variant">Guests</span>
                <form action={headcountAction}>
                  <input type="hidden" name="date" value={date} />
                  <input type="hidden" name="delta" value="-1" />
                  <button className={stepper} aria-label="One fewer person"><Icon name="remove" size={20} /></button>
                </form>
                <span className="w-8 text-center type-title-m" aria-live="polite">{meal.headcount}</span>
                <form action={headcountAction}>
                  <input type="hidden" name="date" value={date} />
                  <input type="hidden" name="delta" value="1" />
                  <button className={stepper} aria-label="One more person"><Icon name="add" size={20} /></button>
                </form>
                <div className="-mr-3 ml-auto flex">
                  {(past || isToday) && <Link href={`/review/${meal.recipe.id}`} className={btnText}>Rate</Link>}
                  <Link href={`/plan/pick?date=${date}`} className={btnText}>Change</Link>
                  <Link href={`/plan/move?date=${date}`} className={btnText}>Move</Link>
                  <form action={removeMealAction}>
                    <input type="hidden" name="date" value={date} />
                    <button className={btnTextMuted}>Remove</button>
                  </form>
                </div>
              </div>
            </div>
          ) : (
            <Link key={date} href={`/plan/pick?date=${date}`} className={`state-layer ${listRow} ${isToday ? "ring-2 ring-inset ring-primary" : ""}`}>
              <span className={`flex-1 ${dayCls}`}>{dayText}</span>
              <span className="inline-flex h-8 items-center gap-1 rounded-sm pr-3 pl-2 type-label-l text-on-surface-variant ring-1 ring-inset ring-outline-variant">
                <Icon name="add" size={18} /> Dinner
              </span>
            </Link>
          );
        })}
      </ListGroup>

      {needsProject && (
        <div className="mt-5 rounded-lg bg-secondary-container p-4 text-on-secondary-container">
          <p className="flex items-center gap-2 type-title-m"><Icon name="skillet" /> Time for a chef meal?</p>
          <p className="type-body-m opacity-90">No from-scratch night in the last couple of weeks.</p>
          {projectIdeas.length > 0 ? (
            <ul className="mt-2 -ml-3">
              {projectIdeas.map((r) => (
                <li key={r.id}><Link href={`/plan/add?recipe=${r.id}&week=${week}`} className={`${btnText} max-w-full`}><span className="truncate">Plan “{r.title}”</span> <Icon name="arrow_forward" size={18} /></Link></li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 type-body-m">Import a from-scratch recipe and tick <b>Chef meal</b> to see ideas here.</p>
          )}
        </div>
      )}

      {isNow && (
        <div className="mt-2 flex justify-center">
          <Link href={`/plan?week=${addDays(now, -7)}`} className={btnText}><Icon name="history" size={18} /> Past dinners</Link>
        </div>
      )}

      {planned.length > 0 && !allPast && (
        <Link href={`/shop?week=${week}`} className={`${btnBig} mt-6 w-full`}>
          <Icon name="shopping_cart" /> Shopping list · {planned.length} dinner{planned.length > 1 ? "s" : ""}
        </Link>
      )}
    </main>
  );
}
