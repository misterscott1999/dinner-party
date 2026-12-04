// The Dinner Party component kit: Material 3 Expressive, built by hand on the Blueberry tokens in
// app/globals.css. Spec: design-research/DESIGN-SYSTEM.md. Colours are M3 roles (bg-primary,
// text-on-surface-variant ...), type is the M3 scale (type-title-m ...), icons are Material Symbols.
import Link from "next/link";
import type { Person, Recipe } from "@/lib/data";
import { GF_LABEL, type GfStatus } from "@/lib/gluten";
import type { IconName } from "@/lib/icons";
import { BUCKETS } from "@/lib/format";

/* ---------- Icons ---------- */

/** A Material Symbols Rounded icon. `fill` uses the filled style (active tabs, selected states). */
export function Icon({ name, fill = false, size, className = "", label }: {
  name: IconName;
  fill?: boolean;
  /** Size in px (default 24). */
  size?: number;
  className?: string;
  /** Spoken name; without it the icon is decorative. */
  label?: string;
}) {
  return (
    <span
      className={`icon ${fill ? "icon-fill" : ""} ${className}`}
      style={size ? { fontSize: size } : undefined}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {name}
    </span>
  );
}

/* ---------- Buttons (class strings, so they work on <button>, <Link> and SubmitButton) ---------- */

const btnBase =
  "state-layer inline-flex shrink-0 items-center justify-center gap-2 rounded-full whitespace-nowrap select-none " +
  "transition-[border-radius] duration-300 ease-spring active:rounded-lg disabled:pointer-events-none disabled:opacity-40";
const small = "h-10 px-4 type-label-l";
const medium = "h-14 px-6 type-title-m";

/** Filled button: the one main action on a screen. */
export const btn = `${btnBase} ${small} bg-primary text-on-primary`;
/** Filled, medium (56dp): the big call to action. */
export const btnBig = `${btnBase} ${medium} bg-primary text-on-primary`;
/** Tonal button: secondary actions that still need weight. */
export const btnTonal = `${btnBase} ${small} bg-secondary-container text-on-secondary-container`;
/** Tonal, medium (56dp). */
export const btnTonalBig = `${btnBase} ${medium} bg-secondary-container text-on-secondary-container`;
/** Outlined button: lower-emphasis alternatives (Cancel, Change). */
export const btnGhost = `${btnBase} ${small} text-on-surface-variant ring-1 ring-inset ring-outline-variant`;
/** Text button: links that act (See all, Clear filters). */
const textBase = `${btnBase} h-10 px-3 type-label-l`;
export const btnText = `${textBase} text-primary`;
/** Text button in a quieter colour (Remove, Forget). */
export const btnTextMuted = `${textBase} text-on-surface-variant`;
/** Standard icon button: 40dp visual inside a 48dp target. */
export const iconBtn = "state-layer inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-on-surface-variant";

/* ---------- Text fields ---------- */

/** Outlined text field (56dp, 4dp corners). Works on input, select and textarea. */
export const input =
  "block w-full min-h-14 rounded-xs border border-outline bg-transparent px-4 py-3.5 type-body-l text-on-surface " +
  "placeholder:text-on-surface-variant/70 outline-none focus:border-primary focus:ring-1 focus:ring-inset focus:ring-primary";
/** Label above a text field. */
export const label = "mb-1.5 block type-label-l text-on-surface-variant";

/* ---------- Chips ---------- */

/** Filter chip classes (32dp, 8dp corners). */
export function chipCls(on: boolean) {
  return `state-layer inline-flex h-8 shrink-0 items-center gap-2 rounded-sm whitespace-nowrap type-label-l ${
    on ? "bg-secondary-container pr-4 pl-2 text-on-secondary-container" : "px-4 text-on-surface-variant ring-1 ring-inset ring-outline-variant"
  }`;
}

/** Filter chip as a link: shows a check when selected. */
export function FilterChip({ href, on, icon, children }: { href: string; on: boolean; icon?: IconName; children: React.ReactNode }) {
  return (
    <Link href={href} scroll={false} aria-current={on ? "true" : undefined} className={`${chipCls(on)} ${!on && icon ? "pl-2" : ""}`}>
      {on ? <Icon name="check" size={18} /> : icon ? <Icon name={icon} size={18} /> : null}
      {children}
    </Link>
  );
}

/** A horizontally scrolling row of chips that bleeds to the screen edges. */
export function ChipRow({ children }: { children: React.ReactNode }) {
  return <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-2">{children}</div>;
}

/* ---------- Labels and badges ---------- */

export function Avatar({ person, size = "md" }: { person: Person; size?: "sm" | "md" | "lg" }) {
  const cls = size === "sm" ? "h-7 w-7 text-sm" : size === "lg" ? "h-20 w-20 text-4xl" : "h-10 w-10 text-xl";
  return (
    <span
      className={`inline-flex ${cls} shrink-0 items-center justify-center rounded-full ring-2 ring-surface`}
      style={{ background: person.color + "33" }}
      title={person.name}
      aria-label={person.name}
    >
      {person.emoji}
    </span>
  );
}

const labelBase = "inline-flex h-6 shrink-0 items-center gap-1 rounded-sm px-2 type-label-m";

/** Gluten-free label: one of the gf-* colour roles with its symbol. */
export function GfBadge({ status, short = false }: { status: GfStatus; short?: boolean }) {
  const g = GF_LABEL[status];
  return (
    <span className={`${labelBase} ${g.cls}`}>
      <Icon name={g.icon} size={16} fill />
      {short ? g.label.replace("GF – ", "").replace("Easy GF swap", "GF swap") : g.label}
    </span>
  );
}

export function BucketBadge({ bucket }: { bucket: Recipe["lastBucket"] }) {
  if (!bucket) return null;
  const b = BUCKETS[bucket];
  return (
    <span className={`${labelBase} ${b.cls}`}>
      <Icon name={b.icon} size={16} />
      {b.label}
    </span>
  );
}

/** Star rating: filled stars in the gold tertiary role. */
export function Stars({ n, size = 16 }: { n: number | null; size?: number }) {
  if (!n) return null;
  return (
    <span className="inline-flex items-center text-tertiary" role="img" aria-label={`${n} of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Icon key={i} name="star" size={size} fill={i < n} className={i < n ? "" : "opacity-40"} />
      ))}
    </span>
  );
}

/** Small red count badge (e.g. new suggestions). */
export function CountBadge({ n, className = "" }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 type-label-s text-on-error ${className}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

/* ---------- Lists ---------- */

/** Segmented list (M3 Expressive): items 2dp apart, 16dp outer corners, 4dp inner corners. */
export function ListGroup({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex flex-col gap-0.5 *:rounded-xs *:first:rounded-t-lg *:last:rounded-b-lg ${className}`}>{children}</div>;
}

/** The surface and padding of one segmented list item (add layout yourself, or use listRow). */
export const listItem = "flex min-h-14 bg-surface-container-lowest px-4 py-3";
/** listItem laid out as a row: centred, 16dp gaps. */
export const listRow = `${listItem} items-center gap-4`;

/** The 56dp leading tile of a recipe: photo, gold bolt for shortcut suppers, or a symbol. */
export function RecipeThumb({ recipe, size = 56 }: { recipe: Pick<Recipe, "imageUrl" | "kind" | "projectMeal">; size?: number }) {
  const style = { width: size, height: size };
  if (recipe.kind === "combo") {
    return (
      <span style={style} className="flex shrink-0 items-center justify-center rounded-sm bg-tertiary-fixed text-on-tertiary-fixed">
        <Icon name="bolt" fill size={size * 0.5} />
      </span>
    );
  }
  if (recipe.imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={recipe.imageUrl} alt="" style={style} className="shrink-0 rounded-sm object-cover" />;
  }
  return (
    <span style={style} className="flex shrink-0 items-center justify-center rounded-sm bg-secondary-container text-on-secondary-container">
      <Icon name={recipe.projectMeal ? "skillet" : "restaurant"} size={size * 0.45} />
    </span>
  );
}

/** A recipe or shortcut supper as a segmented list item (put several inside a ListGroup). */
export function RecipeCard({ recipe, people, overline }: { recipe: Recipe; people: Person[]; overline?: React.ReactNode }) {
  const wanters = recipe.wantBy.map((id) => people.find((p) => p.id === id)).filter(Boolean) as Person[];
  const combo = recipe.kind === "combo";
  const supporting = combo && recipe.components.length
    ? recipe.components.join(" · ")
    : [combo ? "Shortcut supper" : recipe.projectMeal ? "Chef meal" : "Recipe", recipe.minutes ? `${recipe.minutes} min` : ""].filter(Boolean).join(" · ");
  return (
    <Link href={`/r/${recipe.id}`} className={`state-layer ${listItem} items-start gap-4`}>
      <RecipeThumb recipe={recipe} />
      <div className="min-w-0 flex-1">
        {overline && <p className="type-label-m text-on-surface-variant">{overline}</p>}
        <p className="type-title-m line-clamp-2 text-on-surface">{recipe.title}</p>
        <p className="type-body-m line-clamp-1 text-on-surface-variant">
          {supporting}
          {combo && recipe.minutes ? ` · ${recipe.minutes} min` : ""}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <GfBadge status={recipe.gfStatus} short />
          <BucketBadge bucket={recipe.lastBucket} />
          <Stars n={recipe.lastStars} />
        </div>
      </div>
      {wanters.length > 0 && (
        <span className="flex shrink-0 -space-x-2 self-center" title={`Want to try: ${wanters.map((w) => w.name).join(", ")}`}>
          {wanters.map((w) => <Avatar key={w.id} person={w} size="sm" />)}
        </span>
      )}
    </Link>
  );
}

/* ---------- Page structure ---------- */

/** Screen title (headline medium, rounded) with optional supporting line and trailing actions. */
export function PageTitle({ children, sub, back, action }: {
  children: React.ReactNode;
  sub?: React.ReactNode;
  /** Shows a back arrow linking here. */
  back?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mt-2 mb-4">
      {back && (
        <Link href={back} className={`${iconBtn} -ml-3`} aria-label="Back">
          <Icon name="arrow_back" />
        </Link>
      )}
      <div className="flex items-start justify-between gap-3">
        <h1 className="type-headline-m text-on-surface">{children}</h1>
        {action}
      </div>
      {sub && <p className="mt-1 type-body-m text-on-surface-variant">{sub}</p>}
    </div>
  );
}

export function SectionTitle({ children, href, linkText }: { children: React.ReactNode; href?: string; linkText?: string }) {
  return (
    <div className="mt-8 mb-2 flex min-h-10 items-center justify-between">
      <h2 className="type-title-m font-bold text-on-surface">{children}</h2>
      {href && <Link href={href} className={`${btnText} -mr-3`}>{linkText ?? "See all"}</Link>}
    </div>
  );
}

/** Card surface (12dp corners). */
export const card = "rounded-md bg-surface-container-lowest p-4";

export function Empty({ children, icon }: { children: React.ReactNode; icon?: IconName }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg bg-surface-container-low px-4 py-6 text-center type-body-m text-on-surface-variant">
      {icon && <Icon name={icon} size={32} />}
      <div>{children}</div>
    </div>
  );
}

/** Inline link inside running text. */
export const textLink = "font-medium text-primary underline-offset-2 hover:underline";

/**
 * Floating action button, right-aligned above the navigation bar. With a label it is an extended FAB.
 */
export function Fab({ href, icon = "add", children, label: aria }: { href: string; icon?: IconName; children?: React.ReactNode; label?: string }) {
  return (
    <Link
      href={href}
      aria-label={children ? undefined : aria}
      className={`state-layer fixed right-[max(1rem,calc((100vw-36rem)/2+1rem))] bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-20 flex h-14 items-center gap-3 rounded-lg bg-primary-container text-on-primary-container shadow-elev-3 ${
        children ? "pr-5 pl-4 type-title-m" : "w-14 justify-center"
      }`}
    >
      <Icon name={icon} />
      {children}
    </Link>
  );
}

/** "← Somewhere" link at the top of a sub-screen (put an arrow_back Icon first). */
export const backLink =
  "state-layer -ml-3 inline-flex h-12 items-center gap-2 rounded-full pr-4 pl-3 type-label-l text-on-surface-variant";

/** A grey placeholder bar or block for loading skeletons. */
export const skeleton = "animate-pulse rounded-sm bg-surface-container-highest";

const NOTICE = {
  ok: { cls: "bg-gf-ok-container text-on-gf-ok-container", icon: "check_circle" },
  info: { cls: "bg-secondary-container text-on-secondary-container", icon: "lightbulb" },
  warn: { cls: "bg-gf-swap-container text-on-gf-swap-container", icon: "warning" },
  error: { cls: "bg-error-container text-on-error-container", icon: "warning" },
} as const satisfies Record<string, { cls: string; icon: IconName }>;

/** A short message banner: saved, heads-up, or something went wrong. */
export function Notice({ tone = "info", icon, children, className = "" }: {
  tone?: keyof typeof NOTICE;
  icon?: IconName;
  children: React.ReactNode;
  className?: string;
}) {
  const n = NOTICE[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex gap-3 rounded-lg p-4 type-body-m ${n.cls} ${className}`}>
      <Icon name={icon ?? n.icon} size={20} className="mt-px" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/**
 * Segmented button (M3): put on a <label> around a hidden radio. Selected segment fills with
 * secondary-container. Wrap the labels in `segmentedGroup`.
 */
export const segmentedGroup = "flex h-12 overflow-hidden rounded-full ring-1 ring-inset ring-outline";
export const segment =
  "state-layer flex flex-1 cursor-pointer items-center justify-center gap-2 border-l border-outline type-label-l text-on-surface first:border-l-0 " +
  "has-[:checked]:bg-secondary-container has-[:checked]:text-on-secondary-container has-[:focus-visible]:outline-2";

/** Filter chip on a <label> around a hidden checkbox (forms). */
export const chipCheck =
  "state-layer inline-flex h-8 cursor-pointer items-center gap-1 rounded-sm px-4 type-label-l text-on-surface-variant ring-1 ring-inset ring-outline-variant " +
  "has-[:checked]:bg-secondary-container has-[:checked]:pl-2 has-[:checked]:text-on-secondary-container has-[:checked]:ring-0";
