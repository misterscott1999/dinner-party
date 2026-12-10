"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { askCookAction, saveCookNoteAction } from "@/app/actions";
import type { ChatTurn } from "@/lib/cookhelp";
import { Spinner } from "./Pending";
import { Icon } from "./ui";

const STARTERS = [
  "Can I make this gluten-free?",
  "I’m out of an ingredient. What can I use instead?",
  "How do I know when it’s done?",
  "Can I make it less spicy for the kids?",
  "Can I make it a little healthier?",
];

type Props = {
  recipeId: number;
  title: string;
  /** How many people we're cooking for and which step is showing, so Claude can answer for right now. */
  count: number;
  step: number;
  onClose: () => void;
  onSpeak: (text: string) => void;
};

/** Full-screen "Ask Claude" chat over Cook Mode. The conversation is kept on this phone for the recipe. */
export default function CookChat({ recipeId, title, count, step, onClose, onSpeak }: Props) {
  const storeKey = `cook:${recipeId}:chat`;
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<number[]>([]);
  const [pending, start] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(storeKey) ?? "null");
      if (s && Date.now() - s.at < 12 * 3600_000 && Array.isArray(s.turns)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring from localStorage after hydration
        setTurns(s.turns);
      }
    } catch {}
    loaded.current = true;
  }, [storeKey]);
  useEffect(() => {
    if (loaded.current) localStorage.setItem(storeKey, JSON.stringify({ turns, at: Date.now() }));
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, pending, storeKey]);

  function ask(question: string) {
    const q = question.trim();
    if (!q || pending) return;
    const next: ChatTurn[] = [...turns, { role: "you", text: q }];
    setTurns(next);
    setDraft("");
    setError("");
    start(async () => {
      const res = await askCookAction({ recipeId, count, step, turns: next });
      if ("answer" in res) setTurns([...next, { role: "claude", text: res.answer }]);
      else setError(res.error);
    });
  }

  function save(i: number) {
    start(async () => {
      const res = await saveCookNoteAction({ recipeId, text: turns[i].text });
      if (res.ok) setSaved((s) => [...s, i]);
      else setError("Couldn’t save that to the recipe.");
    });
  }

  const small = "state-layer inline-flex h-9 items-center gap-1.5 rounded-full px-3 type-label-l text-primary disabled:opacity-50";

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-surface text-on-surface" role="dialog" aria-label="Ask Claude">
      <header className="mx-auto flex w-full max-w-xl items-center gap-1 px-2 pt-[env(safe-area-inset-top)]">
        <div className="flex h-16 min-w-0 flex-1 items-center gap-2 px-2">
          <Icon name="auto_awesome" className="text-primary" fill />
          <div className="min-w-0">
            <p className="type-title-m">Ask Claude</p>
            <p className="truncate type-label-m text-on-surface-variant">{title} · cooking for {count}</p>
          </div>
        </div>
        {turns.length > 0 && (
          <button type="button" className="state-layer h-10 rounded-full px-3 type-label-l text-on-surface-variant" onClick={() => { setTurns([]); setSaved([]); setError(""); }}>
            Clear
          </button>
        )}
        <button type="button" className="state-layer inline-flex h-12 w-12 items-center justify-center rounded-full" onClick={onClose} aria-label="Back to cooking">
          <Icon name="close" />
        </button>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 overflow-y-auto px-4 pb-4">
        {turns.length === 0 && (
          <div className="pt-4">
            <p className="type-body-l text-on-surface-variant">Ask anything about this recipe: swaps, tweaks, timing, how to tell it’s done. Claude knows the recipe and which step you’re on.</p>
            <div className="mt-4 flex flex-col items-start gap-2">
              {STARTERS.map((s) => (
                <button key={s} type="button" onClick={() => ask(s)} className="state-layer rounded-lg bg-surface-container-high px-4 py-3 text-left type-body-m text-on-surface">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 pt-2" aria-live="polite">
          {turns.map((t, i) =>
            t.role === "you" ? (
              <p key={i} className="ml-10 self-end rounded-xl rounded-br-xs bg-primary-container px-4 py-2.5 type-body-l whitespace-pre-line text-on-primary-container">{t.text}</p>
            ) : (
              <div key={i} className="mr-6">
                <p className="rounded-xl rounded-bl-xs bg-surface-container-high px-4 py-3 type-body-l whitespace-pre-line text-on-surface">{t.text}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  <button type="button" className={small} onClick={() => onSpeak(t.text)}><Icon name="volume_up" size={18} /> Read it</button>
                  <button type="button" className={small} onClick={() => save(i)} disabled={saved.includes(i) || pending}>
                    <Icon name={saved.includes(i) ? "check" : "bookmark_add"} size={18} /> {saved.includes(i) ? "Saved to the recipe’s notes" : "Save to recipe notes"}
                  </button>
                </div>
              </div>
            ),
          )}
          {pending && turns[turns.length - 1]?.role === "you" && (
            <p className="mr-6 flex items-center gap-2 self-start rounded-xl bg-surface-container-high px-4 py-3 type-body-m text-on-surface-variant">
              <Spinner className="h-4 w-4 text-primary" /> Claude is thinking…
            </p>
          )}
          {error && <p className="rounded-md bg-error-container px-4 py-3 type-body-m text-on-error-container">{error}</p>}
        </div>
        <div ref={bottom} />
      </main>

      <form
        className="mx-auto flex w-full max-w-xl items-end gap-2 px-4 pt-2 pb-2"
        onSubmit={(e) => { e.preventDefault(); ask(draft); }}
      >
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(draft); } }}
          rows={1}
          maxLength={1500}
          placeholder="Ask about this recipe…"
          aria-label="Your question"
          className="max-h-32 min-h-14 flex-1 resize-none rounded-xl bg-surface-container-high px-4 py-4 type-body-l text-on-surface outline-none placeholder:text-on-surface-variant focus:ring-2 focus:ring-primary [field-sizing:content]"
        />
        <button type="submit" disabled={!draft.trim() || pending} className="state-layer inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary disabled:opacity-40" aria-label="Ask">
          {pending ? <Spinner className="h-5 w-5" /> : <Icon name="send" />}
        </button>
      </form>
      <p className="mx-auto -mt-1 w-full max-w-xl px-5 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] type-body-s text-on-surface-variant">Claude can get things wrong. Trust your thermometer and the label.</p>
    </div>
  );
}
