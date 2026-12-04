import { redirect } from "next/navigation";

// Discover now lives on the Recipes page as a tab.
export default async function DiscoverRedirect({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const p = new URLSearchParams({ view: "discover" });
  for (const k of ["q", "protein", "quick"]) if (sp[k]) p.set(k, sp[k]!);
  if (sp.gf) p.set("gf", "ok");
  redirect(`/recipes?${p.toString()}`);
}
