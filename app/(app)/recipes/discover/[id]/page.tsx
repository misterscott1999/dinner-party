import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerson } from "@/lib/auth";
import { findBySourceUrl } from "@/lib/data";
import { GF_LABEL, analyzeGluten, gfHeading } from "@/lib/gluten";
import { parseUrl } from "@/lib/importer";
import { SpoonacularError, getRecipeInfo, type FullRecipe } from "@/lib/spoonacular";
import DiscoverSave from "@/components/DiscoverSave";
import { Empty, GfBadge, Icon, backLink, btnGhost, btnTonal, card } from "@/components/ui";
import { LinkSpinner } from "@/components/Pending";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ back?: string }> };

/** Look at a Discover recipe before saving it to our box. */
export default async function DiscoverRecipePage({ params, searchParams }: Props) {
  await requirePerson();
  const { id } = await params;
  const { back: rawBack } = await searchParams;
  const spoonId = Number(id);
  if (!Number.isInteger(spoonId) || spoonId <= 0) notFound();
  // Only go back to our own Recipes page.
  const back = rawBack?.startsWith("/recipes") && !rawBack.startsWith("//") ? rawBack : "/recipes?view=discover";

  let r: FullRecipe | null = null;
  let error = "";
  try {
    r = await getRecipeInfo(spoonId);
  } catch (e) {
    if (!(e instanceof SpoonacularError)) throw e;
    error = e.message;
  }

  const source = r ? parseUrl(r.sourceUrl)?.href ?? null : null;
  const saved = source ? findBySourceUrl(source) : undefined;
  const gf = r ? analyzeGluten([r.title, ...r.ingredients]) : null;

  return (
    <main className="space-y-5 pb-24">
      <Link href={back} className={backLink}><Icon name="arrow_back" size={20} /> Discover <LinkSpinner /></Link>

      {!r ? (
        <Empty icon="warning">{error || "Couldn’t load that recipe."}</Empty>
      ) : (
        <>
          {r.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={r.image} alt="" className="aspect-video w-full rounded-xl object-cover" />
          )}

          <div>
            <p className="flex items-center gap-1.5 type-label-l text-primary"><Icon name="explore" size={18} /> From Discover</p>
            <h1 className="mt-1 type-headline-m text-on-surface">{r.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 type-body-m text-on-surface-variant">
              {r.minutes && <span className="inline-flex items-center gap-1"><Icon name="timer" size={18} /> {r.minutes} min</span>}
              {r.servings && <span className="inline-flex items-center gap-1"><Icon name="group" size={18} /> Serves {r.servings}</span>}
              {gf && <GfBadge status={r.glutenFree && gf.status === "ok" ? "ok" : gf.status} />}
            </div>
            {r.summary && <p className="mt-3 type-body-l text-on-surface">{r.summary}</p>}
          </div>

          {gf && gf.flags.length > 0 && (
            <section className={card}>
              <h2 className="type-title-l text-on-surface">{gfHeading()}</h2>
              <ul className="mt-3 space-y-3">
                {gf.flags.map((f) => (
                  <li key={f.term} className="flex items-start gap-3 type-body-m text-on-surface">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-sm ${GF_LABEL[f.level].cls}`}><Icon name={GF_LABEL[f.level].icon} size={18} fill /></span>
                    <span><b className="font-medium capitalize">{f.term}:</b> {f.tip}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={card}>
            <h2 className="type-title-l text-on-surface">Ingredients</h2>
            {r.ingredients.length ? (
              <ul className="mt-3 space-y-2 type-body-l text-on-surface">
                {r.ingredients.map((i, n) => <li key={n} className="flex items-start gap-3"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{i}</li>)}
              </ul>
            ) : (
              <p className="mt-2 type-body-m text-on-surface-variant">Not listed.</p>
            )}
          </section>

          <section className={card}>
            <h2 className="type-title-l text-on-surface">Steps</h2>
            {r.steps.length ? (
              <ol className="mt-3 space-y-4">
                {r.steps.map((s, n) => (
                  <li key={n} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-container type-label-l text-on-primary-container">{n + 1}</span>
                    <span className="type-body-l text-on-surface">{s}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 type-body-m text-on-surface-variant">The steps are on the original site.</p>
            )}
          </section>

          {source && (
            <a href={source} target="_blank" rel="noreferrer" className={`${btnGhost} w-full`}>
              See the original{r.sourceName ? ` on ${r.sourceName}` : ""} <Icon name="open_in_new" size={18} />
            </a>
          )}

          <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-10">
            {saved ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-high p-3 pl-4 shadow-elev-2">
                <span className="flex items-center gap-2 type-title-s text-on-surface"><Icon name="check_circle" className="text-primary" /> In our recipe box</span>
                <Link href={`/r/${saved}`} className={btnTonal}>Open it</Link>
              </div>
            ) : (
              <div className="rounded-full shadow-elev-3">
                <DiscoverSave spoonId={r.id} big />
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
}
