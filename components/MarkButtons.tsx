import { toggleMarkAction } from "@/app/actions";
import type { Person, Recipe } from "@/lib/data";
import { Avatar, Icon } from "./ui";

/** "Want to try" and "Favorite": M3 toggle buttons (tonal when off, filled when on). */
export default function MarkButtons({ recipe, me, people }: { recipe: Recipe; me: Person; people: Person[] }) {
  const wanted = recipe.wantBy.includes(me.id);
  const faved = recipe.favBy.includes(me.id);
  const others = (ids: number[]) =>
    ids.filter((id) => id !== me.id).map((id) => people.find((p) => p.id === id)).filter(Boolean) as Person[];
  const otherWants = others(recipe.wantBy);
  const otherFavs = others(recipe.favBy);

  // Toggle buttons morph shape when selected (Expressive): round when off, squarer when on.
  const toggle = (on: boolean) =>
    `state-layer flex h-14 w-full items-center justify-center gap-2 type-title-m transition-[border-radius] duration-300 ease-spring ${
      on ? "rounded-lg bg-primary text-on-primary" : "rounded-full bg-secondary-container text-on-secondary-container"
    }`;

  return (
    <div>
      <div className="flex gap-2">
        <form action={toggleMarkAction} className="flex flex-1">
          <input type="hidden" name="recipeId" value={recipe.id} />
          <input type="hidden" name="kind" value="want" />
          <button className={toggle(wanted)} aria-pressed={wanted}>
            <Icon name="favorite" fill={wanted} /> {wanted ? "On my list" : "Want to try"}
          </button>
        </form>
        <form action={toggleMarkAction} className="flex flex-1">
          <input type="hidden" name="recipeId" value={recipe.id} />
          <input type="hidden" name="kind" value="fav" />
          <button className={toggle(faved)} aria-pressed={faved}>
            <Icon name="star" fill={faved} /> Favorite
          </button>
        </form>
      </div>
      {(otherWants.length > 0 || otherFavs.length > 0) && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 type-body-m text-on-surface-variant">
          {otherWants.length > 0 && (
            <span className="flex items-center gap-1">
              Wants to try: {otherWants.map((p) => <Avatar key={p.id} person={p} size="sm" />)}
              <span>{otherWants.map((p) => p.name).join(", ")}</span>
            </span>
          )}
          {otherFavs.length > 0 && (
            <span className="flex items-center gap-1">
              Favorite of: {otherFavs.map((p) => <Avatar key={p.id} person={p} size="sm" />)}
              <span>{otherFavs.map((p) => p.name).join(", ")}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
