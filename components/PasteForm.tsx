"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { extractAction, type ImportState } from "@/app/actions";
import RecipeForm from "./RecipeForm";
import { Spinner } from "./Pending";
import { Icon, Notice, btnBig, input, label } from "./ui";

/** Shrink a phone screenshot to at most 1600px on its long side as a JPEG, so uploads are quick. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("no blob"))), "image/jpeg", 0.85));
  } catch {
    return file; // the server checks type and size
  }
}

export default function PasteForm() {
  const [state, action] = useActionState<ImportState, FormData>(extractAction, null);
  const [pending, start] = useTransition();
  const [shots, setShots] = useState<File[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.delete("images");
    const blobs = await Promise.all(shots.map(shrink));
    blobs.forEach((b, i) => fd.append("images", b, `shot-${i + 1}.jpg`));
    start(() => action(fd));
  }

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="space-y-3">
        <fieldset disabled={pending} className="space-y-3 disabled:opacity-60">
          <div>
            <p className="type-title-m text-on-surface">Screenshots of the recipe</p>
            <p className="type-body-m text-on-surface-variant">From a video, a cookbook page, a text from Grandma… up to 4.</p>
            <input
              ref={fileRef}
              type="file"
              name="images"
              accept="image/*"
              multiple
              className="mt-2 block w-full type-body-m text-on-surface-variant file:mr-3 file:h-10 file:rounded-full file:border-0 file:bg-secondary-container file:px-4 file:type-label-l file:text-on-secondary-container"
              onChange={(e) => setShots(Array.from(e.target.files ?? []).slice(0, 4))}
            />
            {shots.length > 0 && (
              <div className="mt-2 flex gap-2">
                {shots.map((f, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={URL.createObjectURL(f)} alt="" className="h-20 w-14 rounded-sm object-cover" />
                ))}
              </div>
            )}
          </div>
          <div>
            <label htmlFor="text" className={label}>…and/or paste the recipe text</label>
            <textarea id="text" name="text" rows={6} placeholder="Ingredients and steps, a caption, anything with the recipe in it" className={input} maxLength={12000} />
          </div>
          <div>
            <label htmlFor="link" className={label}>Link to the video or page (optional)</label>
            <input id="link" name="link" type="url" inputMode="url" placeholder="https://…" className={input} />
          </div>
        </fieldset>
        <button className={`${btnBig} w-full`} disabled={pending} aria-busy={pending}>
          {pending ? (
            <>
              <Spinner className="h-5 w-5" /> Claude is reading it… (about 15 seconds)
            </>
          ) : (
            <><Icon name="auto_awesome" /> Read the recipe</>
          )}
        </button>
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
