import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import { listPeople, listRecipes, markedIds, type Person, type Recipe } from "@/lib/data";
import { Avatar, Empty, Icon, ListGroup, PageTitle, RecipeCard, SectionTitle, btnText } from "@/components/ui";

function byIds(ids: number[]): Recipe[] {
  const map = new Map(listRecipes({ ids }).map((r) => [r.id, r]));
  return ids.map((id) => map.get(id)).filter(Boolean) as Recipe[];
}

export default async function ListsPage() {
  const me = await requirePerson();
  const people = listPeople();
  const ordered = [me, ...people.filter((p) => p.id !== me.id)];
  // CHEF_MEALS_FOR in .env.local names the family's from-scratch cook; their wants sort first.
  const chefName = (process.env.CHEF_MEALS_FOR ?? "").trim().toLowerCase();
  const chef = chefName ? people.find((p) => p.name.toLowerCase() === chefName) : undefined;
  const projects = listRecipes({ project: true });
  const chefWants = chef ? new Set(markedIds(chef.id, "want")) : new Set<number>();
  projects.sort((a, b) => Number(chefWants.has(b.id)) - Number(chefWants.has(a.id)));

  const personBlock = (p: Person) => {
    const wants = byIds(markedIds(p.id, "want"));
    const favs = byIds(markedIds(p.id, "fav"));
    return (
      <section key={p.id} className="rounded-xl bg-surface-container-low p-4">
        <div className="flex items-center gap-3">
          <Avatar person={p} />
          <h2 className="type-title-l text-on-surface">{p.id === me.id ? `${p.name} (you)` : p.name}</h2>
        </div>
        <h3 className="mt-4 mb-2 flex items-center gap-1.5 type-title-s text-on-surface-variant"><Icon name="favorite" size={18} /> Want to try ({wants.length})</h3>
        <ListGroup>
          {wants.map((r) => <RecipeCard key={r.id} recipe={r} people={people} />)}
        </ListGroup>
        {wants.length === 0 && <Empty>{p.id === me.id ? <>Tap <b>Want to try</b> on any recipe or shortcut supper.</> : "Nothing yet."}</Empty>}
        {favs.length > 0 && (
          <>
            <h3 className="mt-4 mb-2 flex items-center gap-1.5 type-title-s text-on-surface-variant"><Icon name="star" size={18} fill /> Favorites ({favs.length})</h3>
            <ListGroup>{favs.map((r) => <RecipeCard key={r.id} recipe={r} people={people} />)}</ListGroup>
          </>
        )}
      </section>
    );
  };

  return (
    <main>
      <PageTitle action={<Link href="/family" className={`${btnText} -mr-3`}><Icon name="group" size={18} /> Family</Link>}>Wish lists</PageTitle>
      <div className="space-y-3">{ordered.map(personBlock)}</div>

      <SectionTitle>{chef ? `${chef.name}’s chef meals` : "Chef meals"}</SectionTitle>
      <p className="-mt-1 mb-3 type-body-m text-on-surface-variant">Bigger, from-scratch cooking for about every other week. Mark any recipe as a chef meal when you edit it.</p>
      <ListGroup>
        {projects.map((r) => <RecipeCard key={r.id} recipe={r} people={people} />)}
      </ListGroup>
      {projects.length === 0 && <Empty icon="skillet">No chef meals yet. Import a from-scratch recipe and tick “Chef meal”.</Empty>}
    </main>
  );
}
