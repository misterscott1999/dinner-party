import Link from "next/link";
import Browse, { type BrowseParams } from "@/components/Browse";
import DinnersTabs from "@/components/DinnersTabs";
import { CountBadge, Fab, Icon } from "@/components/ui";
import { inboxCount } from "@/lib/suggest";

// The Shortcuts half of the Dinners tab (and its default).
export default async function CombosPage({ searchParams }: { searchParams: Promise<BrowseParams> }) {
  const params = await searchParams;
  const suggested = inboxCount();
  const tile = "state-layer flex h-14 items-center gap-3 rounded-lg px-4 type-title-s";
  return (
    <main>
      <DinnersTabs active="shortcuts" />
      <p className="mb-4 type-body-m text-on-surface-variant">
        No recipe needed: store-bought shortcuts (rotisserie chicken, frozen potstickers, bagged salad…) put together in minutes.
      </p>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <Link href="/combos/build" className={`${tile} bg-tertiary-fixed text-on-tertiary-fixed`}>
          <Icon name="auto_awesome" fill />
          Build one
        </Link>
        <Link href="/combos/inbox" className={`${tile} bg-surface-container-high text-on-surface`}>
          <Icon name="inbox" />
          Suggested
          <CountBadge n={suggested} className="ml-auto" />
        </Link>
      </div>
      <Browse kind="combo" params={params} basePath="/combos" />
      <Fab href="/add?tab=combo">Add shortcut</Fab>
    </main>
  );
}
