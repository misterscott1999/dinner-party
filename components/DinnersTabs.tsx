import Link from "next/link";
import { Icon } from "./ui";

/**
 * The Dinners tab: a title and two equal primary tabs, Shortcuts (default) and Recipes.
 * Shortcuts keeps its weight by being first, the default, and half the bar.
 */
export default function DinnersTabs({ active }: { active: "shortcuts" | "recipes" }) {
  const tab = (key: typeof active, href: string, icon: "bolt" | "menu_book", text: string) => {
    const on = key === active;
    return (
      <Link
        href={href}
        aria-current={on ? "page" : undefined}
        className={`state-layer relative flex h-12 flex-1 items-center justify-center gap-2 type-title-s ${on ? "text-primary" : "text-on-surface-variant"}`}
      >
        <Icon name={icon} fill={on} size={20} />
        {text}
        {on && <span className="absolute inset-x-6 bottom-0 h-[3px] rounded-t-full bg-primary" />}
      </Link>
    );
  };
  return (
    <div className="mt-2 mb-4">
      <h1 className="type-headline-m text-on-surface">Dinners</h1>
      <nav className="-mx-4 mt-2 flex border-b border-outline-variant" aria-label="Dinners">
        {tab("shortcuts", "/combos", "bolt", "Shortcuts")}
        {tab("recipes", "/recipes", "menu_book", "Recipes")}
      </nav>
    </div>
  );
}
