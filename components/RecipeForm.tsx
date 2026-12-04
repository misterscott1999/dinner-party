import { saveRecipeAction } from "@/app/actions";
import { PROTEINS, STARCHES, VEGGIES } from "@/lib/taxonomy";
import { Icon, btnBig, chipCheck, input, label, segment, segmentedGroup } from "./ui";

export type RecipeFormValues = {
  id?: number;
  kind?: "recipe" | "combo";
  title?: string;
  description?: string;
  sourceUrl?: string | null;
  videoUrl?: string | null;
  imageUrl?: string | null;
  servings?: number | null;
  minutes?: number | null;
  ingredients?: string[];
  steps?: string[];
  components?: string[];
  how?: string;
  protein?: string;
  starch?: string;
  veggies?: string[];
  projectMeal?: boolean;
  gfNote?: string;
};

// Works without JavaScript: the recipe/combo switch shows the right fields with CSS :has().
export default function RecipeForm({ values = {}, submitLabel }: { values?: RecipeFormValues; submitLabel?: string }) {
  const kind = values.kind ?? "recipe";
  const isEdit = !!values.id;
  return (
    <form action={saveRecipeAction} className="group space-y-4">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      {values.imageUrl && <input type="hidden" name="imageUrl" value={values.imageUrl} />}

      <fieldset className={segmentedGroup}>
        <legend className="sr-only">Type</legend>
        {(["recipe", "combo"] as const).map((k) => (
          <label key={k} className={`group/seg ${segment}`}>
            <input type="radio" name="kind" value={k} id={`kind-${k}`} defaultChecked={kind === k} className="peer sr-only" />
            <Icon name="check" size={18} className="hidden group-has-[:checked]/seg:inline-block" />
            <Icon name={k === "recipe" ? "menu_book" : "bolt"} size={18} className="group-has-[:checked]/seg:hidden" />
            {k === "recipe" ? "Recipe" : "Shortcut supper"}
          </label>
        ))}
      </fieldset>

      <div>
        <label className={label} htmlFor="title">Name</label>
        <input id="title" name="title" required defaultValue={values.title} className={input}
          placeholder="Potstickers, rice & cucumber" />
      </div>

      {/* Combo fields */}
      <div className="hidden space-y-4 group-has-[#kind-combo:checked]:block">
        <div>
          <label className={label} htmlFor="components">What goes in it (one per line)</label>
          <textarea id="components" name="components" rows={4} defaultValue={values.components?.join("\n")}
            className={input} placeholder={"Frozen potstickers\nMicrowave rice\nCucumber"} />
        </div>
        <div>
          <label className={label} htmlFor="how">How (a line or two)</label>
          <textarea id="how" name="how" rows={2} defaultValue={values.how} className={input}
            placeholder="Pan-fry potstickers, microwave rice, slice cucumber with rice vinegar." />
        </div>
      </div>

      {/* Recipe fields */}
      <div className="space-y-4 group-has-[#kind-combo:checked]:hidden">
        <div>
          <label className={label} htmlFor="ingredients">Ingredients (one per line)</label>
          <textarea id="ingredients" name="ingredients" rows={6} defaultValue={values.ingredients?.join("\n")}
            className={input} placeholder={"1 lb chicken thighs\n2 tbsp soy sauce\n..."} />
        </div>
        <div>
          <label className={label} htmlFor="steps">Steps (one per line)</label>
          <textarea id="steps" name="steps" rows={6} defaultValue={values.steps?.join("\n")} className={input} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={label} htmlFor="minutes">Minutes</label>
          <input id="minutes" name="minutes" type="number" inputMode="numeric" min={1} defaultValue={values.minutes ?? ""} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="servings">Serves</label>
          <input id="servings" name="servings" type="number" inputMode="numeric" min={1} defaultValue={values.servings ?? ""} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="protein">Main protein</label>
          <select id="protein" name="protein" defaultValue={values.protein ?? ""} className={input}>
            <option value="">{isEdit ? "—" : "Guess for me"}</option>
            {PROTEINS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="starch">Main starch</label>
          <select id="starch" name="starch" defaultValue={values.starch ?? ""} className={input}>
            <option value="">{isEdit ? "—" : "Guess for me"}</option>
            {STARCHES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <fieldset>
        <legend className={label}>Veggies {isEdit ? "" : "(leave blank to guess)"}</legend>
        <div className="flex flex-wrap gap-2">
          {VEGGIES.map((v) => (
            <label key={v} className={`group/chip ${chipCheck}`}>
              <input type="checkbox" name="veggies" value={v} defaultChecked={values.veggies?.includes(v)} className="sr-only" />
              <Icon name="check" size={18} className="hidden group-has-[:checked]/chip:inline-block" />
              {v}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="state-layer flex min-h-14 cursor-pointer items-center gap-4 rounded-lg bg-surface-container-lowest px-4 py-3">
        <Icon name="skillet" className="text-on-surface-variant" />
        <span className="flex-1"><span className="block type-title-m text-on-surface">Chef meal</span><span className="type-body-m text-on-surface-variant">Bigger, from-scratch cooking</span></span>
        <input type="checkbox" name="projectMeal" defaultChecked={values.projectMeal} className="h-5 w-5 accent-primary" />
      </label>

      <div>
        <label className={label} htmlFor="gfNote">Gluten-free note (optional)</label>
        <input id="gfNote" name="gfNote" defaultValue={values.gfNote} className={input} placeholder="Use GF panko and tamari" />
      </div>

      <div>
        <label className={label} htmlFor="description">Notes (optional)</label>
        <textarea id="description" name="description" rows={3} defaultValue={values.description} className={input} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="sourceUrl">Recipe link (optional)</label>
          <input id="sourceUrl" name="sourceUrl" type="url" defaultValue={values.sourceUrl ?? ""} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="videoUrl">Video link (optional)</label>
          <input id="videoUrl" name="videoUrl" type="url" defaultValue={values.videoUrl ?? ""} className={input} />
        </div>
      </div>

      <button className={`${btnBig} w-full`}>{submitLabel ?? (isEdit ? "Save changes" : "Save")}</button>
    </form>
  );
}
