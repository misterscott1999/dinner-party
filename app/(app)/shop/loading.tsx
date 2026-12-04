import { LoadingIndicator } from "@/components/Pending";

/** Shown right away while the shopping list checks prices and stock at our Walmart. */
export default function Loading() {
  return (
    <main aria-busy="true">
      <h1 className="mt-4 text-center type-headline-s text-on-surface">Shopping</h1>
      <div className="mt-10 flex flex-col items-center gap-4 type-body-l text-on-surface-variant">
        <LoadingIndicator label="Checking prices" />
        Checking prices at our Walmart…
      </div>
    </main>
  );
}
