import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerson } from "@/lib/auth";
import { getRecipe } from "@/lib/data";
import RecipeForm from "@/components/RecipeForm";
import { Icon, Notice, backLink } from "@/components/ui";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

export default async function EditRecipePage({ params, searchParams }: Props) {
  await requirePerson();
  const { id } = await params;
  const { error } = await searchParams;
  const recipe = getRecipe(Number(id));
  if (!recipe) notFound();
  return (
    <main>
      <Link href={`/r/${recipe.id}`} className={backLink}><Icon name="arrow_back" size={20} /> Back</Link>
      <h1 className="mt-1 mb-4 type-headline-m text-on-surface">Edit</h1>
      {error === "title" && <Notice tone="error" className="mb-4">Give it a name.</Notice>}
      <RecipeForm values={recipe} />
    </main>
  );
}
