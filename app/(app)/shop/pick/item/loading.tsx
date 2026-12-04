import { LoadingIndicator } from "@/components/Pending";
import { Icon, backLink } from "@/components/ui";

/** Shown right away while the item page loads the product from Walmart. */
export default function Loading() {
  return (
    <main aria-busy="true">
      <p className={backLink}><Icon name="arrow_back" size={20} /> Back to results</p>
      <div className="mt-2 flex aspect-square w-full items-center justify-center rounded-xl bg-surface-container-low">
        <LoadingIndicator label="Getting the details" />
      </div>
      <p className="mt-4 type-body-l text-on-surface-variant">Getting the details from Walmart…</p>
    </main>
  );
}
