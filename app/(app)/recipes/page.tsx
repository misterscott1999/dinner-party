import Link from "next/link";
import Browse, { FILTER_KEYS, type BrowseParams } from "@/components/Browse";
import DinnersTabs from "@/components/DinnersTabs";
import DiscoverResults from "@/components/DiscoverResults";
import { LinkSpinner, SearchBox } from "@/components/Pending";
import { Fab, Icon } from "@/components/ui";

// Filters both tabs understand, kept when switching between "Discover new" and "Our recipe box".
const SHARED = ["q", "quick", "gf", "protein"] as const;
// Filters only the recipe box has: a link carrying one of these means the box.
const BOX_ONLY = ["bucket", "starch", "veg", "project"] as const;

// The Recipes half of the Dinners tab.
export default async function RecipesPage({ searchParams }: { searchParams: Promise<BrowseParams & { view?: string; page?: string }> }) {
  const params = await searchParams;
  // Discover new is the default tab; the recipe box is ?view=box.
  const discover = params.view !== "box" && !BOX_ONLY.some((k) => params[k]);
  const q = params.q ?? "";

  const tabHref = (toDiscover: boolean) => {
    const p = new URLSearchParams();
    if (!toDiscover) p.set("view", "box");
    for (const k of SHARED) if (params[k]) p.set(k, k === "gf" ? "ok" : params[k]!);
    const s = p.toString();
    return s ? `/recipes?${s}` : "/recipes";
  };
  // The search box keeps this tab's other filters.
  const keep: Record<string, string> = {};
  if (discover) {
    keep.view = "discover";
    for (const k of SHARED) if (k !== "q" && params[k]) keep[k] = params[k]!;
  } else {
    keep.view = "box";
    for (const k of FILTER_KEYS) if (k !== "q" && params[k]) keep[k] = params[k]!;
  }

  // Secondary tabs (M3): text only, a thin indicator under the whole tab.
  const tab = (on: boolean, to: string, icon: "explore" | "menu_book", text: string) => (
    <Link href={to} scroll={false} aria-current={on ? "page" : undefined}
      className={`state-layer relative flex h-12 flex-1 items-center justify-center gap-1.5 type-title-s ${on ? "text-on-surface" : "text-on-surface-variant"}`}>
      <Icon name={icon} size={18} />
      {text} <LinkSpinner className="h-3 w-3" />
      {on && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />}
    </Link>
  );

  return (
    <main>
      <DinnersTabs active="recipes" />

      <SearchBox
        key={`${discover}-${q}`}
        path="/recipes"
        params={keep}
        name="q"
        value={q}
        placeholder={discover ? "Search new recipes (tacos, curry…)" : "Search recipes or ingredients"}
      />

      <nav className="-mx-4 mt-3 mb-2 flex border-b border-outline-variant" aria-label="Recipes">
        {tab(discover, tabHref(true), "explore", "Discover new")}
        {tab(!discover, tabHref(false), "menu_book", "Our recipe box")}
      </nav>

      {discover ? (
        <DiscoverResults params={params} />
      ) : (
        <Browse kind="recipe" params={params} basePath="/recipes" baseQuery={{ view: "box" }} showSearch={false} discoverHref={tabHref(true)} />
      )}
      <Fab href="/add" icon="link">Import</Fab>
    </main>
  );
}
