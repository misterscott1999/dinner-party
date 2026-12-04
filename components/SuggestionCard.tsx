import Link from "next/link";
import { addSuggestionAction, skipSuggestionAction } from "@/app/actions";
import type { Suggestion } from "@/lib/suggest";
import { analyzeGluten } from "@/lib/gluten";
import { GfBadge, Icon, btn, btnGhost, btnTonal } from "./ui";
import { SubmitButton } from "./Pending";

/** One of Claude's combo ideas, with Add / Skip. */
export default function SuggestionCard({ s, note }: { s: Suggestion; note?: string }) {
  const gf = analyzeGluten([s.title, ...s.components]);
  return (
    <article className={`rounded-lg bg-surface-container-lowest p-4 ${s.status === "skipped" ? "opacity-50" : ""}`}>
      <div className="flex gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-sm bg-tertiary-fixed text-on-tertiary-fixed"><Icon name="bolt" fill /></span>
        <div className="min-w-0 flex-1">
      {note && <p className="type-label-m text-on-surface-variant">{note}</p>}
      <h3 className="type-title-l text-on-surface">{s.title}</h3>
      <p className="mt-1 flex flex-wrap items-center gap-2 type-body-m text-on-surface-variant">
        {s.minutes ? <span className="inline-flex items-center gap-1"><Icon name="timer" size={16} /> {s.minutes} min</span> : null}
        <GfBadge status={gf.status} short />
      </p>
              </div>
      </div>
      <ul className="mt-3 space-y-1 type-body-m text-on-surface">
        {s.components.map((c) => (
          <li key={c} className="flex items-start gap-2"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{c}</li>
        ))}
      </ul>
      {s.how && <p className="mt-3 type-body-m text-on-surface-variant">{s.how}</p>}
      {s.gfNote && <p className="mt-3 flex gap-2 rounded-md bg-gf-ok-container p-3 type-body-m text-on-gf-ok-container"><Icon name="check_circle" size={18} />{s.gfNote}</p>}

      <div className="mt-4 flex items-center gap-2">
        {s.status === "added" && s.recipeId ? (
          <Link href={`/r/${s.recipeId}`} className={btnTonal}><Icon name="check" size={18} /> Added · open it</Link>
        ) : s.status === "skipped" ? (
          <span className="type-label-l text-on-surface-variant">Skipped</span>
        ) : (
          <>
            <form action={addSuggestionAction}>
              <input type="hidden" name="id" value={s.id} />
              <SubmitButton className={btn}><span className="flex items-center gap-2"><Icon name="add" size={18} /> Add to our shortcuts</span></SubmitButton>
            </form>
            <form action={skipSuggestionAction}>
              <input type="hidden" name="id" value={s.id} />
              <SubmitButton className={btnGhost}>Skip</SubmitButton>
            </form>
          </>
        )}
      </div>
    </article>
  );
}
