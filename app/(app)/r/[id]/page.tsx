import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerson } from "@/lib/auth";
import { getRecipe, listPeople, reviewsFor } from "@/lib/data";
import { niceDate } from "@/lib/format";
import { GF_LABEL, gfHeading } from "@/lib/gluten";
import { deleteRecipeAction } from "@/app/actions";
import MarkButtons from "@/components/MarkButtons";
import AutoRefresh from "@/components/AutoRefresh";
import { Spinner } from "@/components/Pending";
import { moreStatusFor } from "@/lib/suggest";
import { Avatar, BucketBadge, GfBadge, Icon, Notice, Stars, backLink, btnBig, btnGhost, btnText, btnTonalBig, card } from "@/components/ui";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

export default async function RecipePage({ params, searchParams }: Props) {
  const me = await requirePerson();
  const { id } = await params;
  const sp = await searchParams;
  const recipe = getRecipe(Number(id));
  if (!recipe) notFound();
  const people = listPeople();
  const reviews = reviewsFor(recipe.id);
  const addedBy = people.find((p) => p.id === recipe.addedBy);
  const isCombo = recipe.kind === "combo";
  const more = isCombo ? moreStatusFor(recipe.id) : null;

  const h2 = "type-title-l text-on-surface";
  const bullet = <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />;

  return (
    <main className="space-y-5">
      <Link href={isCombo ? "/combos" : "/recipes?view=box"} className={backLink}><Icon name="arrow_back" size={20} /> {isCombo ? "Shortcuts" : "Recipes"}</Link>

      {sp.new && <Notice tone="ok">Imported! Give it a quick look, and tap Edit if anything came through wrong.</Notice>}
      {sp.already && <Notice>This one’s already in the recipe box.</Notice>}
      {more && (
        <Link href="/combos/inbox" className="state-layer flex items-center gap-3 rounded-lg bg-surface-container-high p-4 type-title-s text-on-surface">
          {more.running ? (
            <>
              <Spinner className="h-5 w-5 text-primary" /> Claude is thinking up 5 more like this…
              <AutoRefresh />
            </>
          ) : (
            <><Icon name="lightbulb" className="text-primary" /> <span className="flex-1">Claude suggested {more.waiting} more like this</span> <Icon name="chevron_right" /></>
          )}
        </Link>
      )}
      {sp.reviewed && <Notice tone="ok">Thanks! Review saved.</Notice>}

      {recipe.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={recipe.imageUrl} alt="" className="aspect-video w-full rounded-xl object-cover" />
      )}

      <div>
        <p className="flex items-center gap-1.5 type-label-l text-primary">
          <Icon name={isCombo ? "bolt" : recipe.projectMeal ? "skillet" : "menu_book"} size={18} fill={isCombo} />
          {isCombo ? "Shortcut supper" : recipe.projectMeal ? "Chef meal" : "Recipe"}
        </p>
        <h1 className="mt-1 type-headline-m text-on-surface">{recipe.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 type-body-m text-on-surface-variant">
          {recipe.minutes && <span className="inline-flex items-center gap-1"><Icon name="timer" size={18} /> {recipe.minutes} min</span>}
          {recipe.servings && <span className="inline-flex items-center gap-1"><Icon name="group" size={18} /> Serves {recipe.servings}</span>}
          <GfBadge status={recipe.gfStatus} />
          <BucketBadge bucket={recipe.lastBucket} />
          <Stars n={recipe.lastStars} />
        </div>
      </div>

      {recipe.lastBucket === "tweak" && recipe.lastNote && (
        <Notice tone="warn" icon="build"><p className="type-title-s">Next time</p><p className="mt-0.5">{recipe.lastNote}</p></Notice>
      )}
      {recipe.lastBucket === "never" && (
        <Notice tone="error" icon="block">
          Marked <b>Never again</b> on {niceDate(recipe.lastCooked!)}.{recipe.lastNote ? ` “${recipe.lastNote}”` : ""}
        </Notice>
      )}

      <MarkButtons recipe={recipe} me={me} people={people} />

      {(isCombo || recipe.steps.length > 0) && (
        <Link href={`/cook/${recipe.id}`} className={`${btnBig} h-16 w-full type-title-m`}><Icon name="cooking" /> Start cooking</Link>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/plan/add?recipe=${recipe.id}`} className={btnTonalBig}><Icon name="calendar_month" /> Plan it</Link>
        <Link href={`/review/${recipe.id}`} className={btnTonalBig}><Icon name="star" /> How was it?</Link>
      </div>

      {isCombo ? (
        <section className={card}>
          <h2 className={h2}>What goes in it</h2>
          <ul className="mt-3 space-y-2 type-body-l text-on-surface">
            {recipe.components.map((c) => (
              <li key={c} className="flex items-start gap-3">{bullet}{c}</li>
            ))}
          </ul>
          {recipe.how && (
            <>
              <h2 className={`${h2} mt-5`}>How</h2>
              <p className="mt-2 type-body-l text-on-surface">{recipe.how}</p>
            </>
          )}
        </section>
      ) : (
        <>
          <section className={card}>
            <h2 className={h2}>Ingredients</h2>
            {recipe.ingredients.length ? (
              <ul className="mt-3 space-y-2 type-body-l text-on-surface">
                {recipe.ingredients.map((c, i) => (
                  <li key={i} className="flex items-start gap-3">{bullet}{c}</li>
                ))}
              </ul>
            ) : <p className="mt-2 type-body-m text-on-surface-variant">No ingredients yet.</p>}
          </section>
          <section className={card}>
            <h2 className={h2}>Steps</h2>
            {recipe.steps.length ? (
              <ol className="mt-3 space-y-4">
                {(() => {
                  let n = 0;
                  return recipe.steps.map((s, i) =>
                    s.startsWith("— ") ? (
                      <li key={i} className="type-title-s text-on-surface-variant">{s.replace(/—/g, "").trim()}</li>
                    ) : (
                      <li key={i} className="flex gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-container type-label-l text-on-primary-container">{++n}</span>
                        <span className="type-body-l text-on-surface">{s}</span>
                      </li>
                    ),
                  );
                })()}
              </ol>
            ) : <p className="mt-2 type-body-m text-on-surface-variant">No steps yet.</p>}
          </section>
        </>
      )}

      {(recipe.gfFlags.length > 0 || recipe.gfNote) && (
        <section className={card}>
          <h2 className={h2}>{gfHeading()}</h2>
          {recipe.gfNote && <p className="mt-2 type-title-s text-on-surface">{recipe.gfNote}</p>}
          <ul className="mt-3 space-y-3">
            {recipe.gfFlags.map((f) => (
              <li key={f.term} className="flex items-start gap-3 type-body-m text-on-surface">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-sm ${GF_LABEL[f.level].cls}`}>
                  <Icon name={GF_LABEL[f.level].icon} size={18} fill />
                </span>
                <span><b className="font-medium capitalize">{f.term}:</b> {f.tip}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {recipe.description && (
        <section className={card}>
          <h2 className={h2}>Notes</h2>
          <p className="mt-2 whitespace-pre-line type-body-m text-on-surface-variant">{recipe.description}</p>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {[recipe.protein, recipe.starch, ...recipe.veggies].filter(Boolean).map((t) => (
          <span key={t} className="inline-flex h-8 items-center rounded-sm px-3 type-label-l text-on-surface-variant ring-1 ring-inset ring-outline-variant">{t}</span>
        ))}
      </div>

      {(recipe.sourceUrl || recipe.videoUrl) && (
        <div className="flex flex-wrap gap-2">
          {recipe.videoUrl && <a href={recipe.videoUrl} target="_blank" rel="noreferrer" className={btnGhost}><Icon name="videocam" size={18} /> Watch the video</a>}
          {recipe.sourceUrl && <a href={recipe.sourceUrl} target="_blank" rel="noreferrer" className={btnGhost}><Icon name="open_in_new" size={18} /> Original recipe</a>}
        </div>
      )}

      {reviews.length > 0 && (
        <section>
          <h2 className={h2}>How it went</h2>
          <div className="mt-3 flex flex-col gap-0.5 *:rounded-xs *:first:rounded-t-lg *:last:rounded-b-lg">
            {reviews.map((rv) => {
              const who = people.find((p) => p.id === rv.personId);
              return (
                <div key={rv.id} className="bg-surface-container-lowest px-4 py-3">
                  <div className="flex items-center gap-2">
                    {who && <Avatar person={who} size="sm" />}
                    <span className="type-title-s text-on-surface">{niceDate(rv.cookedOn)}</span>
                    <Stars n={rv.stars} />
                    <span className="ml-auto"><BucketBadge bucket={rv.bucket} /></span>
                  </div>
                  {rv.note && <p className="mt-1 type-body-m text-on-surface-variant">{rv.note}</p>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="flex items-center justify-between border-t border-outline-variant pt-3 type-body-m text-on-surface-variant">
        <span>
          {addedBy ? <>Added by {addedBy.emoji} {addedBy.name}</> : recipe.origin === "starter" ? "From the starter library" : ""}
        </span>
        <div className="-mr-3 flex items-center">
          <Link href={`/r/${recipe.id}/edit`} className={btnText}><Icon name="edit" size={18} /> Edit</Link>
          <details className="relative">
            <summary className="state-layer inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-full px-3 type-label-l text-error [&::-webkit-details-marker]:hidden"><Icon name="delete" size={18} /> Delete</summary>
            <form action={deleteRecipeAction} className="absolute right-0 bottom-12 z-10 w-64 rounded-xl bg-surface-container-high p-4 shadow-elev-2">
              <input type="hidden" name="id" value={recipe.id} />
              <p className="mb-3 type-body-m text-on-surface">Delete “{recipe.title}” and its reviews? This can’t be undone.</p>
              <button className="state-layer h-10 w-full rounded-full bg-error type-label-l text-on-error">Yes, delete</button>
            </form>
          </details>
        </div>
      </div>
    </main>
  );
}
