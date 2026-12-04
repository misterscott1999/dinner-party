import { LoadingIndicator } from "@/components/Pending";
import { Icon, backLink } from "@/components/ui";

export default function Loading() {
  return (
    <main aria-busy="true">
      <p className={backLink}><Icon name="arrow_back" size={20} /> Discover</p>
      <div className="mt-2 flex aspect-video w-full items-center justify-center rounded-xl bg-surface-container-low">
        <LoadingIndicator label="Getting the recipe" />
      </div>
      <p className="mt-4 type-body-l text-on-surface-variant">Getting the recipe…</p>
    </main>
  );
}
