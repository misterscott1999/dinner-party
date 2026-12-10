"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { scaleLine } from "@/lib/ingredients";
import CookChat from "./CookChat";
import { Icon, btnBig, btnTonalBig } from "./ui";

export type CookStep = { text: string; section: string };

type Props = {
  id: number;
  title: string;
  ingredients: string[];
  /** Recipes scale by headcount; a shortcut supper's components don't have amounts. */
  scalable: boolean;
  servings: number;
  headcount: number;
  steps: CookStep[];
  tweak: string;
  gf: { heading: string; note: string; flags: string[] } | null;
};

type Timer = { endsAt: number; total: number; label: string; pausedLeft: number | null };

// ---- Browser speech recognition (Chrome/Android; patchy on iPhone). Not in TypeScript's DOM types. ----
type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<SpeechResult> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};
type RecognitionCtor = new () => Recognition;
const recognitionCtor = (): RecognitionCtor | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const noSubscribe = () => () => {};

/** "simmer 10 to 12 minutes" -> 10 minutes; "bake 1 hour" -> 60. Null when the step has no time in it. */
function minutesIn(text: string): number | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:(?:-|–|to)\s*\d+(?:\.\d+)?\s*)?(minutes?|mins?|hours?|hrs?)\b/i);
  if (!m) return null;
  const n = Number(m[1]) * (/^h/i.test(m[2]) ? 60 : 1);
  return n > 0 && n <= 240 ? n : null;
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(s % 60).padStart(2, "0")}`;
};

/** Big, one-step-at-a-time cooking screen: keeps the screen on, scales amounts, timers, hands-free voice. */
export default function CookMode({ id, title, ingredients, scalable, servings, headcount, steps, tweak, gf }: Props) {
  const total = steps.length;
  const [pos, setPos] = useState(-1); // -1 = get ready (ingredients), 0..total-1 = steps, total = done
  const [count, setCount] = useState(headcount);
  const [checked, setChecked] = useState<number[]>([]);
  const [awake, setAwake] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [timer, setTimer] = useState<Timer | null>(null);
  const [now, setNow] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const canListen = useSyncExternalStore(noSubscribe, () => !!recognitionCtor(), () => false);
  const audio = useRef<AudioContext | null>(null);
  const command = useRef<(heard: string) => void>(() => {});
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const restored = useRef(false);

  const factor = scalable ? count / servings : 1;
  const lines = ingredients.map((raw) => (scalable ? scaleLine(raw, factor) : raw));
  const step = pos >= 0 && pos < total ? steps[pos] : null;
  const stepMinutes = step ? minutesIn(step.text) : null;
  const left = timer ? (timer.pausedLeft ?? timer.endsAt - now) : 0;
  const ringing = !!timer && timer.pausedLeft == null && now > 0 && left <= 0;
  const storeKey = `cook:${id}`;

  const go = (delta: number) => setPos((p) => Math.max(-1, Math.min(total, p + delta)));
  const textFor = (p: number) =>
    p < 0 ? `${title}. You'll need: ${lines.join(", ")}.` : p >= total ? "That's the last step. Enjoy dinner!" : `Step ${p + 1}. ${steps[p].text}`;

  function speak(text: string) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }

  function startTimer(minutes: number, label: string) {
    // Make the alarm's sound from this tap, so phones allow it to play later.
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    } catch {}
    const t = Date.now();
    setNow(t);
    setTimer({ endsAt: t + minutes * 60_000, total: minutes, label, pausedLeft: null });
  }
  function pauseTimer() {
    if (!timer) return;
    if (timer.pausedLeft == null) setTimer({ ...timer, pausedLeft: timer.endsAt - Date.now() });
    else setTimer({ ...timer, endsAt: Date.now() + timer.pausedLeft, pausedLeft: null });
  }

  // Pick up where this phone left off (same recipe, within 6 hours), then keep saving.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) ?? "null");
      if (saved && Date.now() - saved.at < 6 * 3600_000) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring from localStorage after hydration
        setPos(Math.max(-1, Math.min(total, Number(saved.pos) || 0)));
        setChecked(Array.isArray(saved.checked) ? saved.checked : []);
        if (saved.count >= 1 && saved.count <= 30) setCount(saved.count);
      }
    } catch {}
    restored.current = true;
  }, [storeKey, total]);
  useEffect(() => {
    if (!restored.current) return;
    if (pos >= total) localStorage.removeItem(storeKey);
    else localStorage.setItem(storeKey, JSON.stringify({ pos, checked, count, at: Date.now() }));
  }, [pos, checked, count, storeKey, total]);

  // Keep the screen on while this page is open (asks again after switching apps).
  useEffect(() => {
    if (!("wakeLock" in navigator)) {
      queueMicrotask(() => setAwake(false));
      return;
    }
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const grab = () => {
      navigator.wakeLock
        .request("screen")
        .then((l) => {
          if (done) return void l.release();
          lock = l;
          setAwake(true);
          l.addEventListener("release", () => setAwake(false));
        })
        .catch(() => setAwake(false));
    };
    const onVisible = () => document.visibilityState === "visible" && grab();
    grab();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, []);

  // Timer tick, and the alarm: beeps and buzzes until someone taps Stop.
  useEffect(() => {
    if (!timer || timer.pausedLeft != null) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [timer]);
  useEffect(() => {
    if (!ringing) return;
    const beep = () => {
      navigator.vibrate?.([300, 150, 300]);
      const ctx = audio.current;
      if (!ctx) return;
      for (const at of [0, 0.35, 0.7]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.25, ctx.currentTime + at);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + 0.25);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + at);
        osc.stop(ctx.currentTime + at + 0.25);
      }
    };
    beep();
    const t = setInterval(beep, 2000);
    return () => clearInterval(t);
  }, [ringing]);

  // What a spoken word or a key does; refreshed every render so it sees the current step.
  useEffect(() => {
    command.current = (heard: string) => {
      const said = heard.toLowerCase();
      if (/\b(stop|okay|ok|dismiss)\b/.test(said) && ringing) return setTimer(null);
      if (/\b(next|continue|forward)\b/.test(said)) return go(1);
      if (/\b(back|previous|last one)\b/.test(said)) return go(-1);
      if (/\b(repeat|again|read|what)\b/.test(said)) return speak(textFor(pos));
      if (/\btimer\b/.test(said) && stepMinutes) return startTimer(stepMinutes, `Step ${pos + 1}`);
    };
  });

  // Read each new step aloud while hands-free is on.
  useEffect(() => {
    if (listening) speak(textFor(pos));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the step changes or hands-free turns on
  }, [pos, listening]);

  // Hands-free: listen for "next", "back", "repeat", "timer", "stop". Chrome stops listening now and then; restart it.
  useEffect(() => {
    if (!listening) return;
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    let on = true;
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (e) => {
      if (speechSynthesis.speaking) return; // don't act on our own voice
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) command.current(e.results[i][0].transcript);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        on = false;
        setListening(false);
        setVoiceNote("The microphone is blocked for this site. Allow it in the browser's settings, or use the buttons.");
      }
    };
    rec.onend = () => {
      if (on) setTimeout(() => on && rec.start(), 300);
    };
    try {
      rec.start();
    } catch {}
    return () => {
      on = false;
      rec.onend = null;
      rec.abort();
      speechSynthesis.cancel();
    };
  }, [listening]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, [role=dialog]")) return; // typing a question
      if (e.key === "ArrowRight" || e.key === " ") command.current("next");
      else if (e.key === "ArrowLeft") command.current("back");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleCheck = (i: number) => setChecked((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]));
  const topBtn = "state-layer inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full";

  const ingredientList = (
    <ul className="flex flex-col gap-0.5 *:rounded-xs *:first:rounded-t-lg *:last:rounded-b-lg">
      {lines.map((line, i) => {
        const on = checked.includes(i);
        return (
          <li key={i}>
            <button
              type="button"
              onClick={() => toggleCheck(i)}
              aria-pressed={on}
              className="state-layer flex min-h-14 w-full items-center gap-4 bg-surface-container-lowest px-4 py-3 text-left"
            >
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-xs ring-2 ring-inset ${on ? "bg-primary text-on-primary ring-primary" : "ring-outline"}`}>
                {on && <Icon name="check" size={18} />}
              </span>
              <span className={`type-body-l ${on ? "text-on-surface-variant line-through" : "text-on-surface"}`}>{line}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
    <div
      className="fixed inset-0 flex flex-col bg-surface text-on-surface"
      onTouchStart={(e) => (swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (!s) return;
        const dx = e.changedTouches[0].clientX - s.x;
        const dy = e.changedTouches[0].clientY - s.y;
        if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
      }}
    >
      {/* Top bar */}
      <header className="mx-auto w-full max-w-xl px-2 pt-[env(safe-area-inset-top)]">
        <div className="flex h-16 items-center gap-1">
          <Link href={`/r/${id}`} className={topBtn} aria-label="Leave Cook Mode"><Icon name="close" /></Link>
          <div className="min-w-0 flex-1 px-1">
            <p className="truncate type-title-m">{title}</p>
            <p className="type-label-m text-on-surface-variant">
              {pos < 0 ? "Get ready" : pos >= total ? "Done" : `Step ${pos + 1} of ${total}`}
              {awake === true && " · screen stays on"}
            </p>
          </div>
          <button type="button" className={topBtn} onClick={() => { setListening(false); setChatOpen(true); }} aria-label="Ask Claude about this recipe">
            <Icon name="auto_awesome" className="text-primary" />
          </button>
          <button type="button" className={topBtn} onClick={() => speak(textFor(pos))} aria-label="Read this aloud">
            <Icon name="volume_up" />
          </button>
          {canListen && (
            <button
              type="button"
              className={`${topBtn} ${listening ? "bg-primary text-on-primary" : ""}`}
              onClick={() => { setVoiceNote(""); setListening((l) => !l); }}
              aria-pressed={listening}
              aria-label={listening ? "Stop hands-free" : "Hands-free: say next, back, repeat"}
            >
              <Icon name={listening ? "mic" : "mic_off"} fill={listening} />
            </button>
          )}
        </div>
        <div className="mx-2 h-1 overflow-hidden rounded-full bg-surface-container-highest" aria-hidden>
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(Math.max(0, pos + (pos >= total ? 0 : 1)) / (total + 1)) * 100}%` }} />
        </div>
      </header>

      {/* The step */}
      <main className="mx-auto w-full max-w-xl flex-1 overflow-y-auto px-4 pt-5 pb-6">
        {listening && <p className="mb-4 rounded-md bg-primary-container px-4 py-3 type-body-m text-on-primary-container">Listening. Say <b>“next”</b>, <b>“back”</b>, <b>“repeat”</b>{stepMinutes ? <>, <b>“timer”</b></> : null} or <b>“stop”</b>.</p>}
        {voiceNote && <p className="mb-4 rounded-md bg-error-container px-4 py-3 type-body-m text-on-error-container">{voiceNote}</p>}

        {pos < 0 ? (
          <>
            <h1 className="type-headline-m">Get everything out</h1>
            {tweak && (
              <p className="mt-3 flex gap-2 rounded-md bg-gf-swap-container p-3 type-body-m text-on-gf-swap-container">
                <Icon name="build" size={18} /><span><b>Last time:</b> {tweak}</span>
              </p>
            )}
            {scalable && (
              <div className="mt-4 flex items-center gap-3 rounded-lg bg-surface-container-high p-3">
                <Icon name="group" className="text-on-surface-variant" />
                <span className="flex-1 type-title-m">Cooking for {count}</span>
                <button type="button" className={`${topBtn} bg-surface-container-highest`} onClick={() => setCount((c) => Math.max(1, c - 1))} aria-label="One fewer"><Icon name="remove" /></button>
                <span className="w-6 text-center type-title-l" aria-live="polite">{count}</span>
                <button type="button" className={`${topBtn} bg-surface-container-highest`} onClick={() => setCount((c) => Math.min(30, c + 1))} aria-label="One more"><Icon name="add" /></button>
              </div>
            )}
            {scalable && Math.abs(factor - 1) > 0.01 && (
              <p className="mt-2 type-body-s text-on-surface-variant">Amounts are changed from the recipe’s {servings} servings. Tap an item once it’s out.</p>
            )}
            <div className="mt-4">{lines.length ? ingredientList : <p className="type-body-m text-on-surface-variant">No ingredients listed.</p>}</div>
            {gf && (
              <div className="mt-4 rounded-lg bg-gf-ok-container p-4 text-on-gf-ok-container">
                <p className="flex items-center gap-2 type-title-m"><Icon name="check_circle" size={20} />{gf.heading}</p>
                {gf.note && <p className="mt-1 type-body-m">{gf.note}</p>}
                {gf.flags.map((f) => <p key={f} className="mt-1 type-body-m first-letter:uppercase">{f}</p>)}
              </div>
            )}
          </>
        ) : step ? (
          <>
            {step.section && <p className="mb-2 type-title-s text-primary">{step.section}</p>}
            <p className={step.text.length > 220 ? "type-headline-s" : "type-headline-m"}>{step.text}</p>
            {stepMinutes && !timer && (
              <button type="button" className={`${btnTonalBig} mt-6`} onClick={() => startTimer(stepMinutes, `Step ${pos + 1}`)}>
                <Icon name="timer" /> Start a {stepMinutes} min timer
              </button>
            )}
            {lines.length > 0 && (
              <details className="mt-8 rounded-lg bg-surface-container-low">
                <summary className="state-layer flex h-14 cursor-pointer list-none items-center gap-2 rounded-lg px-4 type-title-m [&::-webkit-details-marker]:hidden">
                  <Icon name="format_list_bulleted" size={20} /> Ingredients{scalable ? ` for ${count}` : ""}
                </summary>
                <div className="px-2 pb-2">{ingredientList}</div>
              </details>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center pt-10 text-center">
            <span className="flex h-24 w-24 items-center justify-center rounded-full bg-tertiary-fixed text-on-tertiary-fixed"><Icon name="celebration" size={48} fill /></span>
            <h1 className="mt-6 type-headline-l">Dinner’s ready!</h1>
            <p className="mt-2 type-body-l text-on-surface-variant">After you eat, give it a quick rating so we know whether to make it again.</p>
            <Link href={`/review/${id}`} className={`${btnBig} mt-8 w-full`}><Icon name="star" fill /> How was it?</Link>
            <Link href={`/r/${id}`} className={`${btnTonalBig} mt-2 w-full`}>Back to the recipe</Link>
          </div>
        )}
      </main>

      {/* Running timer, or the alarm */}
      {timer && (
        <div className="mx-auto w-full max-w-xl px-4 pb-2">
          {ringing ? (
            <button type="button" onClick={() => setTimer(null)} className="flex h-16 w-full animate-pulse items-center justify-center gap-3 rounded-full bg-error type-title-l text-on-error">
              <Icon name="timer" fill /> Time’s up! Tap to stop
            </button>
          ) : (
            <div className="flex h-14 items-center gap-2 rounded-full bg-tertiary-fixed pr-1 pl-5 text-on-tertiary-fixed">
              <Icon name="timer" />
              <span className="flex-1 type-title-l tabular-nums" role="timer">{clock(left)}<span className="ml-2 type-body-m opacity-80">{timer.label}</span></span>
              <button type="button" className={topBtn} onClick={pauseTimer} aria-label={timer.pausedLeft == null ? "Pause timer" : "Resume timer"}>
                <Icon name={timer.pausedLeft == null ? "pause" : "play_arrow"} />
              </button>
              <button type="button" className={topBtn} onClick={() => setTimer(null)} aria-label="Cancel timer"><Icon name="close" /></button>
            </div>
          )}
        </div>
      )}

      {/* Back / Next: big enough for a floury knuckle */}
      {pos < total && (
        <nav className="mx-auto grid w-full max-w-xl grid-cols-[1fr_2fr] gap-2 px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <button type="button" onClick={() => go(-1)} disabled={pos < 0} className={`${btnTonalBig} h-20 disabled:opacity-40`}>
            <Icon name="chevron_left" /> Back
          </button>
          <button type="button" onClick={() => go(1)} className={`${btnBig} h-20 type-title-l`}>
            {pos < 0 ? "Start cooking" : pos === total - 1 ? "Finish" : "Next"} <Icon name="chevron_right" />
          </button>
        </nav>
      )}
    </div>
    {chatOpen && (
      <CookChat recipeId={id} title={title} count={count} step={pos} onClose={() => setChatOpen(false)} onSpeak={speak} />
    )}
    </>
  );
}
