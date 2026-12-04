import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import { listRecipes } from "@/lib/data";
import { Icon, ListGroup, PageTitle, listRow, textLink } from "@/components/ui";

// The fridge QR code points here: pick what we ate, then rate it.
export default async function ReviewPickPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePerson();
  const { q } = await searchParams;
  const results = q ? listRecipes({ q, limit: 30 }) : [];
  const recent = q ? [] : listRecipes({ order: "recent", limit: 6 });
  const all = q ? [] : listRecipes({});

  const row = (r: { id: number; title: string; kind: string }) => (
    <Link key={r.id} href={`/review/${r.id}`} className={`state-layer ${listRow}`}>
      {r.kind === "combo" && <Icon name="bolt" fill size={20} className="text-tertiary" />}
      <span className="min-w-0 flex-1 type-title-m text-on-surface">{r.title}</span>
      <span className="flex items-center type-label-l text-primary">Rate <Icon name="chevron_right" size={20} /></span>
    </Link>
  );

  return (
    <main>
      <PageTitle sub="Find what we ate tonight.">How was dinner?</PageTitle>
      <form action="/review" role="search" className="mb-4 flex h-14 items-center gap-2 rounded-full bg-surface-container-high px-4 text-on-surface focus-within:ring-2 focus-within:ring-primary">
        <Icon name="search" className="text-on-surface-variant" />
        <input name="q" type="search" autoFocus defaultValue={q} placeholder="Search…" aria-label="Search" className="h-full min-w-0 flex-1 bg-transparent type-body-l outline-none placeholder:text-on-surface-variant" />
      </form>
      {q ? (
        <>
          <ListGroup>{results.map(row)}</ListGroup>
          {results.length === 0 && <p className="type-body-m text-on-surface-variant">Nothing found. <Link className={textLink} href="/add?tab=combo">Add it as a shortcut supper?</Link></p>}
        </>
      ) : (
        <>
          {recent.length > 0 && <h2 className="mb-2 type-title-s text-on-surface-variant">Recently added</h2>}
          <ListGroup className="mb-6">{recent.map(row)}</ListGroup>
          <h2 className="mb-2 type-title-s text-on-surface-variant">Everything A–Z</h2>
          <ListGroup>{all.map(row)}</ListGroup>
        </>
      )}
    </main>
  );
}
