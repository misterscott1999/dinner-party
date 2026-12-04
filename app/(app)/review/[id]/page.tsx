import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerson } from "@/lib/auth";
import { getRecipe } from "@/lib/data";
import { BUCKETS, today } from "@/lib/format";
import { reviewAction } from "@/app/actions";
import { Icon, Notice, backLink, btnBig, input, label } from "@/components/ui";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

// One overall review per meal: stars, a bucket and an optional note. Works without JavaScript.
export default async function ReviewPage({ params, searchParams }: Props) {
  await requirePerson();
  const { id } = await params;
  const { error } = await searchParams;
  const recipe = getRecipe(Number(id));
  if (!recipe) notFound();

  return (
    <main>
      <Link href={`/r/${recipe.id}`} className={`${backLink} max-w-full`}><Icon name="arrow_back" size={20} /> <span className="truncate">{recipe.title}</span></Link>
      <h1 className="mt-1 type-headline-m text-on-surface">How was it?</h1>
      <p className="mt-1 type-body-l text-on-surface-variant">{recipe.title}</p>

      <form action={reviewAction} className="mt-6 space-y-6">
        <input type="hidden" name="recipeId" value={recipe.id} />

        <fieldset>
          <legend className={label}>Stars</legend>
          {/* Reverse order so checking a star also lights up the ones before it (pure CSS). */}
          <div className="flex flex-row-reverse justify-end gap-1">
            {[5, 4, 3, 2, 1].map((n) => (
              <label key={n} className="contents">
                <input type="radio" name="stars" value={n} required className="peer sr-only" aria-label={`${n} star${n > 1 ? "s" : ""}`} />
                <span className="icon icon-fill cursor-pointer rounded-full text-outline-variant transition-colors peer-checked:text-tertiary peer-focus-visible:outline-2 peer-hover:text-tertiary/60 [font-size:3rem]" aria-hidden>star</span>
              </label>
            ))}
          </div>
          {error === "stars" && <Notice tone="error" className="mt-2">Pick some stars.</Notice>}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className={label}>Make it again?</legend>
          {(Object.keys(BUCKETS) as (keyof typeof BUCKETS)[]).map((b) => (
            <label key={b} className="state-layer flex min-h-[72px] cursor-pointer items-center gap-4 rounded-lg bg-surface-container-lowest px-4 py-3 ring-inset has-[:checked]:bg-secondary-container has-[:checked]:ring-2 has-[:checked]:ring-primary">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${BUCKETS[b].cls}`}><Icon name={BUCKETS[b].icon} /></span>
              <span className="flex-1">
                <span className="block type-title-m text-on-surface">{BUCKETS[b].label}</span>
                <span className="type-body-m text-on-surface-variant">{BUCKETS[b].hint}</span>
              </span>
              <input type="radio" name="bucket" value={b} defaultChecked={b === "repeat"} className="h-5 w-5 accent-primary" />
            </label>
          ))}
        </fieldset>

        <div>
          <label className={label} htmlFor="note">Note (optional)</label>
          <textarea id="note" name="note" rows={3} className={input} placeholder="Double the sauce next time. Kids wanted more rice." />
          <p className="mt-1 type-body-s text-on-surface-variant">Picked Tweak? This note shows at the top of the recipe next time.</p>
        </div>

        <div>
          <label className={label} htmlFor="cookedOn">When</label>
          <input id="cookedOn" name="cookedOn" type="date" defaultValue={today()} className={input} />
        </div>

        <button className={`${btnBig} w-full`}><Icon name="check" /> Save review</button>
      </form>
    </main>
  );
}
