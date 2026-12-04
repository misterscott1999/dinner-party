"use client";

import { useActionState } from "react";
import { buildComboAction, type BuildState } from "@/app/actions";
import { PROTEINS, STARCHES, VEGGIES } from "@/lib/taxonomy";
import { Spinner } from "./Pending";
import { Icon, Notice, btnBig, chipCheck, input } from "./ui";

// Shortcuts families tend to have in the freezer or pantry.
const ON_HAND = [
  "Rotisserie chicken", "Frozen potstickers", "Frozen meatballs", "Precooked sausage", "Ground beef", "Eggs",
  "Deli meat", "Canned beans", "Frozen chicken strips", "Frozen fish sticks", "Tortillas", "Microwave rice",
  "Pasta", "Ramen", "Bagged salad", "Frozen veggies", "Shredded cheese", "Jarred sauce",
];

const chip = `group/chip ${chipCheck} capitalize`;
const check = <Icon name="check" size={18} className="hidden group-has-[:checked]/chip:inline-block" />;

function Chips({ name, values, type = "checkbox" }: { name: string; values: readonly string[]; type?: "checkbox" | "radio" }) {
  return (
    <div className="flex flex-wrap gap-2">
      {type === "radio" && (
        <label className={chip}>
          <input type="radio" name={name} value="" defaultChecked className="sr-only" />
          {check}any
        </label>
      )}
      {values.map((v) => (
        <label key={v} className={chip}>
          <input type={type} name={name} value={v} className="sr-only" />
          {check}{v}
        </label>
      ))}
    </div>
  );
}

export default function BuildComboForm() {
  const [state, action, pending] = useActionState<BuildState, FormData>(buildComboAction, null);
  return (
    <form action={action} className="space-y-5">
      <fieldset disabled={pending} className="space-y-5 disabled:opacity-60">
        <section>
          <h2 className="mb-2 type-title-m text-on-surface">What do we have?</h2>
          <Chips name="onHand" values={ON_HAND} />
          <input name="onHandMore" placeholder="Anything else? (comma separated)" className={`${input} mt-3`} maxLength={200} />
        </section>
        <section>
          <h2 className="mb-2 type-title-m text-on-surface">Protein <span className="type-body-m text-on-surface-variant">(optional)</span></h2>
          <Chips name="protein" values={PROTEINS} type="radio" />
        </section>
        <section>
          <h2 className="mb-2 type-title-m text-on-surface">Starch <span className="type-body-m text-on-surface-variant">(optional)</span></h2>
          <Chips name="starch" values={STARCHES} type="radio" />
        </section>
        <section>
          <h2 className="mb-2 type-title-m text-on-surface">Veggies <span className="type-body-m text-on-surface-variant">(optional)</span></h2>
          <Chips name="veggies" values={VEGGIES} />
        </section>
        <section>
          <h2 className="mb-2 type-title-m text-on-surface">How much time?</h2>
          <div className="grid grid-cols-4 gap-2">
            {[10, 15, 20, 30].map((m) => (
              <label key={m} className={`${chip} justify-center`}>
                <input type="radio" name="minutes" value={m} defaultChecked={m === 20} className="sr-only" />
                {check}{m} min
              </label>
            ))}
          </div>
        </section>
        <section>
          <label htmlFor="notes" className="mb-2 block type-title-m text-on-surface">Anything else? <span className="type-body-m text-on-surface-variant">(optional)</span></label>
          <input id="notes" name="notes" placeholder="e.g. something cozy, no spicy, use up the zucchini" className={input} maxLength={200} />
        </section>
      </fieldset>

      {state?.error && <Notice tone="error">{state.error}</Notice>}

      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5rem)]">
        <button className={`${btnBig} w-full shadow-elev-3`} disabled={pending} aria-busy={pending}>
          {pending ? (
            <>
              <Spinner className="h-5 w-5" /> Claude is thinking… (about 15 seconds)
            </>
          ) : (
            <><Icon name="auto_awesome" /> Give me 3 ideas</>
          )}
        </button>
      </div>
    </form>
  );
}
