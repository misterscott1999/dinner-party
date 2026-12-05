import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerson } from "@/lib/auth";
import { getRecipe } from "@/lib/data";
import { isIsoDate, today } from "@/lib/format";
import { gfHeading } from "@/lib/gluten";
import { mealOn, servingsOf } from "@/lib/plan";
import CookMode, { type CookStep } from "@/components/CookMode";

// Full screen, outside the (app) layout: no top bar or bottom tabs while cooking.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cook Mode · Dinner Party" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ for?: string; date?: string }> };

export default async function CookPage({ params, searchParams }: Props) {
  await requirePerson();
  const { id } = await params;
  const sp = await searchParams;
  const recipe = getRecipe(Number(id));
  if (!recipe) notFound();

  // Headcount: ?for=N, else tonight's (or ?date=) plan if it's this meal, else what the recipe serves.
  const servings = servingsOf(recipe);
  const planned = mealOn(isIsoDate(sp.date) ? sp.date : today());
  const asked = Math.round(Number(sp.for));
  const headcount =
    asked >= 1 && asked <= 30 ? asked : planned?.recipe.id === recipe.id ? planned.headcount : servings;

  const isCombo = recipe.kind === "combo";
  const steps: CookStep[] = [];
  if (isCombo) {
    // A shortcut supper's "how" is a line or three: one sentence per step.
    for (const s of recipe.how.split(/(?<=[.!?])\s+/)) if (s.trim()) steps.push({ text: s.trim(), section: "" });
    if (!steps.length) steps.push({ text: "Heat what needs heating, then put it all together.", section: "" });
  } else {
    let section = "";
    for (const s of recipe.steps) {
      if (s.startsWith("— ")) section = s.replace(/—/g, "").trim();
      else if (s.trim()) steps.push({ text: s.trim(), section });
    }
  }

  return (
    <CookMode
      id={recipe.id}
      title={recipe.title}
      ingredients={isCombo ? recipe.components : recipe.ingredients}
      scalable={!isCombo}
      servings={servings}
      headcount={headcount}
      steps={steps}
      tweak={recipe.lastBucket === "tweak" ? recipe.lastNote : ""}
      gf={
        recipe.gfNote || recipe.gfFlags.length
          ? { heading: gfHeading(), note: recipe.gfNote, flags: recipe.gfFlags.map((f) => `${f.term}: ${f.tip}`) }
          : null
      }
    />
  );
}
