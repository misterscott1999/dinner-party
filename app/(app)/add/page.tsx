import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import ImportForm from "@/components/ImportForm";
import RecipeForm from "@/components/RecipeForm";
import PasteForm from "@/components/PasteForm";
import { Icon, Notice, PageTitle } from "@/components/ui";
import type { IconName } from "@/lib/icons";

const TABS: { key: string; label: string; icon: IconName }[] = [
  { key: "link", label: "Link", icon: "link" },
  { key: "paste", label: "Photo", icon: "photo_camera" },
  { key: "type", label: "Type", icon: "edit" },
  { key: "combo", label: "Shortcut", icon: "bolt" },
];

export default async function AddPage({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string }> }) {
  await requirePerson();
  const { tab = "link", error } = await searchParams;
  return (
    <main>
      <PageTitle>Add to the box</PageTitle>
      {/* Primary tabs: icon over label */}
      <nav className="-mx-4 mb-5 flex border-b border-outline-variant" aria-label="How to add">
        {TABS.map((t) => {
          const on = tab === t.key;
          return (
            <Link key={t.key} href={`/add?tab=${t.key}`} aria-current={on ? "page" : undefined}
              className={`state-layer relative flex h-16 flex-1 flex-col items-center justify-center gap-0.5 type-title-s ${on ? "text-primary" : "text-on-surface-variant"}`}>
              <Icon name={t.icon} fill={on} />
              {t.label}
              {on && <span className="absolute inset-x-4 bottom-0 h-[3px] rounded-t-full bg-primary" />}
            </Link>
          );
        })}
      </nav>
      {error === "title" && <Notice tone="error" className="mb-4">Give it a name.</Notice>}
      {tab === "link" && <ImportForm />}
      {tab === "paste" && <PasteForm />}
      {tab === "type" && <RecipeForm values={{ kind: "recipe" }} />}
      {tab === "combo" && (
        <>
          <p className="mb-4 type-body-m text-on-surface-variant">What did we throw together tonight? Just the store-bought parts and a line on how.</p>
          <RecipeForm values={{ kind: "combo", servings: 5 }} submitLabel="Save shortcut supper" />
        </>
      )}
    </main>
  );
}
