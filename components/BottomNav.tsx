"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { IconName } from "@/lib/icons";

// Material 3 navigation bar: five destinations. Dinners holds Shortcuts (/combos) and Recipes (/recipes).
const TABS: { href: string; label: string; icon: IconName; match: string[] }[] = [
  { href: "/", label: "Home", icon: "home", match: [] },
  { href: "/plan", label: "Plan", icon: "calendar_month", match: ["/plan"] },
  { href: "/combos", label: "Dinners", icon: "dinner_dining", match: ["/combos", "/recipes", "/discover", "/r/", "/add"] },
  { href: "/lists", label: "Lists", icon: "favorite", match: ["/lists"] },
  { href: "/shop", label: "Shop", icon: "shopping_cart", match: ["/shop"] },
];

export default function BottomNav({ dinnersBadge = 0 }: { dinnersBadge?: number }) {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 bg-surface-container pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex h-16 max-w-xl">
        {TABS.map((t) => {
          const active = t.href === "/" ? path === "/" : t.match.some((m) => path.startsWith(m));
          const badge = t.label === "Dinners" ? dinnersBadge : 0;
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`group flex h-full flex-col items-center justify-center gap-1 ${active ? "text-on-surface" : "text-on-surface-variant"}`}
              >
                <span
                  className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200 ${
                    active ? "bg-secondary-container text-on-secondary-container" : "group-hover:bg-on-surface/8"
                  }`}
                >
                  <span aria-hidden className={`icon ${active ? "icon-fill" : ""}`}>{t.icon}</span>
                  {badge > 0 && (
                    <span className="absolute top-0.5 left-[calc(50%+4px)] inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 type-label-s text-on-error" aria-label={`${badge} new`}>
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                </span>
                <span className={`type-label-m ${active ? "font-bold" : ""}`}>{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
