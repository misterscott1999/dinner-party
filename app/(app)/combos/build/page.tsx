import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import { claudeReady } from "@/lib/claude";
import { batchSuggestions } from "@/lib/suggest";
import BuildComboForm from "@/components/BuildComboForm";
import SuggestionCard from "@/components/SuggestionCard";
import { Empty, Icon, backLink, btnGhost } from "@/components/ui";
import { LinkSpinner } from "@/components/Pending";

export default async function BuildComboPage({ searchParams }: { searchParams: Promise<{ batch?: string }> }) {
  await requirePerson();
  const { batch } = await searchParams;
  const ideas = batch && /^[0-9a-f-]{36}$/.test(batch) ? batchSuggestions(batch) : [];

  return (
    <main>
      <Link href="/combos" className={backLink}><Icon name="arrow_back" size={20} /> Shortcuts</Link>
      <h1 className="mt-1 mb-2 type-headline-m text-on-surface">Build a shortcut supper</h1>

      {batch ? (
        <>
          <p className="mb-4 type-body-m text-on-surface-variant">Claude’s ideas. Add the ones that sound good; they go into our shortcut suppers.</p>
          {ideas.length ? (
            <div className="space-y-3">{ideas.map((s) => <SuggestionCard key={s.id} s={s} />)}</div>
          ) : (
            <Empty icon="lightbulb">Those ideas are gone. Ask again below.</Empty>
          )}
          <Link href="/combos/build" className={`${btnGhost} mt-5 w-full`}><Icon name="refresh" size={18} /> Try different picks <LinkSpinner /></Link>
        </>
      ) : !claudeReady() ? (
        <Empty icon="warning">Claude isn’t set up on the home computer yet.</Empty>
      ) : (
        <>
          <p className="mb-5 type-body-m text-on-surface-variant">Tap what’s in the freezer or pantry and what sounds good. Claude suggests 3 shortcut suppers.</p>
          <BuildComboForm />
        </>
      )}
    </main>
  );
}
