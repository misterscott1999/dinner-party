import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import { inboxSuggestions, recentFailures, runningJobs } from "@/lib/suggest";
import SuggestionCard from "@/components/SuggestionCard";
import AutoRefresh from "@/components/AutoRefresh";
import { Empty, Icon, Notice, backLink } from "@/components/ui";
import { Spinner } from "@/components/Pending";

export default async function SuggestedInboxPage() {
  await requirePerson();
  const ideas = inboxSuggestions();
  const running = runningJobs();
  const failed = recentFailures();

  return (
    <main>
      <Link href="/combos" className={backLink}><Icon name="arrow_back" size={20} /> Shortcuts</Link>
      <h1 className="mt-1 type-headline-m text-on-surface">Suggested shortcut suppers</h1>
      <p className="mt-1 mb-4 type-body-m text-on-surface-variant">When someone adds a shortcut supper, Claude suggests 5 more like it. Add the good ones; skip the rest.</p>

      {running.length > 0 && (
        <div className="mb-3 flex items-center gap-3 rounded-lg bg-surface-container-high p-4 type-title-s text-on-surface">
          <Spinner className="h-5 w-5 text-primary" />
          Claude is thinking up 5 more like {running.map((r) => `“${r.title}”`).join(", ")}…
          <AutoRefresh />
        </div>
      )}
      {failed.map((f, i) => (
        <Notice key={i} tone="warn" className="mb-3">
          Couldn’t get ideas for “{f.title}”: {f.message}
        </Notice>
      ))}

      {ideas.length ? (
        <div className="space-y-3">
          {ideas.map((s) => (
            <SuggestionCard key={s.id} s={s} note={s.sourceTitle ? `Like “${s.sourceTitle}”` : undefined} />
          ))}
        </div>
      ) : (
        !running.length && <Empty icon="inbox">Nothing waiting. Add a shortcut supper of your own and ideas show up here.</Empty>
      )}
    </main>
  );
}
