"use client";

import { useActionState } from "react";
import { saveDiscoveredAction, type DiscoverSaveState } from "@/app/actions";
import { Spinner } from "./Pending";
import { Icon, btn, btnBig } from "./ui";

/** "Save to our recipes" for one Discover result: fetches the full recipe, then opens it. */
export default function DiscoverSave({ spoonId, big = false }: { spoonId: number; big?: boolean }) {
  const [state, action, pending] = useActionState<DiscoverSaveState, FormData>(saveDiscoveredAction, null);
  return (
    <form action={action}>
      <input type="hidden" name="spoonId" value={spoonId} />
      <button className={`relative ${big ? `${btnBig} w-full` : btn}`} disabled={pending} aria-busy={pending}>
        <span className={`flex items-center gap-2 ${pending ? "invisible" : ""}`}><Icon name="add" size={big ? 24 : 18} />{big ? "Save to our recipes" : "Save"}</span>
        {pending && (
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner />
          </span>
        )}
      </button>
      {state?.error && <p className="mt-1 type-body-s text-error">{state.error}</p>}
    </form>
  );
}
