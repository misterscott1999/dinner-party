"use client";

import { useActionState } from "react";
import { importAction, type ImportState } from "@/app/actions";
import RecipeForm from "./RecipeForm";
import { Icon, Notice, btnBig, input, label } from "./ui";
import { Spinner } from "./Pending";

export default function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importAction, null);
  return (
    <div className="space-y-6">
      <form action={action} className="space-y-3">
        <label htmlFor="url" className={label}>Paste a recipe link</label>
        <input id="url" name="url" type="url" required inputMode="url" placeholder="https://…" className={input}
          defaultValue={state?.partial.sourceUrl ?? state?.partial.videoUrl ?? ""} />
        <p className="type-body-m text-on-surface-variant">
          Works with many recipe sites (we keep just the ingredients and steps, no ads). If a site won’t share, you can paste the recipe in instead. For TikTok, Reels and YouTube links, Claude reads the recipe from the caption when it’s there.
        </p>
        <button className={`${btnBig} w-full`} disabled={pending}>{pending ? <><Spinner className="h-5 w-5" /> Reading it…</> : <><Icon name="link" /> Import recipe</>}</button>
      </form>

      {state && (
        <div className="space-y-4">
          <Notice tone={state.tone === "good" ? "ok" : "warn"}>{state.message}</Notice>
          <RecipeForm
            key={JSON.stringify(state.partial)}
            values={{
              kind: "recipe",
              title: state.partial.title,
              description: state.partial.description,
              sourceUrl: state.partial.sourceUrl,
              videoUrl: state.partial.videoUrl,
              imageUrl: state.partial.imageUrl,
              ingredients: state.partial.ingredients,
              steps: state.partial.steps,
              minutes: state.partial.minutes,
              servings: state.partial.servings,
            }}
          />
        </div>
      )}
    </div>
  );
}
