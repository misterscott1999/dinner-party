import type { Bucket } from "./data";
import type { IconName } from "./icons";

export const BUCKETS: Record<Bucket, { label: string; icon: IconName; cls: string; hint: string }> = {
  repeat: { label: "Repeat", icon: "replay", cls: "bg-gf-ok-container text-on-gf-ok-container", hint: "Make it again" },
  tweak: { label: "Tweak", icon: "build", cls: "bg-gf-swap-container text-on-gf-swap-container", hint: "Good, but change something" },
  never: { label: "Never again", icon: "block", cls: "bg-error-container text-on-error-container", hint: "Not for us" },
};

/** Today's date on this computer (local time), as YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function niceDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function parse(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const isIsoDate = (s: string | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export function addDays(iso: string, n: number): string {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

/** Monday of the week that holds this date. */
export function weekStartOf(iso: string): string {
  const d = parse(iso);
  const back = (d.getDay() + 6) % 7;
  return addDays(iso, -back);
}

/**
 * Plan and Shop show 7 days at a time, starting today by default ("week" in their URLs is the first day).
 * The window that shows a date: the next 7 days if it's in them, otherwise 7 days starting on it.
 */
export function windowFor(iso: string): string {
  const t = today();
  return iso >= t && iso <= addDays(t, 6) ? t : iso;
}
export function planHref(date: string): string {
  const start = windowFor(date);
  return start === today() ? "/plan" : `/plan?week=${start}`;
}

export function dayLabel(iso: string): { weekday: string; short: string } {
  const d = parse(iso);
  return {
    weekday: d.toLocaleDateString("en-US", { weekday: "long" }),
    short: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
  };
}

export function weekLabel(weekStart: string): string {
  const end = addDays(weekStart, 6);
  const f = (iso: string) => parse(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${f(weekStart)} – ${f(end)}`;
}

export const stars =(n: number) => "★".repeat(n) + "☆".repeat(5 - n);
