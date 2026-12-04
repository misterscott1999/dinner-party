import { LoadingIndicator } from "@/components/Pending";
import { Icon, ListGroup, backLink, listRow, skeleton } from "@/components/ui";

/** Shown right away while the pick page asks Walmart for results. */
export default function Loading() {
  return (
    <main aria-busy="true">
      <p className={backLink}><Icon name="arrow_back" size={20} /> Shopping list</p>
      <div className="mt-4 flex items-center gap-4 type-body-l text-on-surface-variant">
        <LoadingIndicator label="Searching Walmart" size={40} />
        Searching Walmart…
      </div>
      <ListGroup className="mt-4">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className={listRow}>
            <div className={`h-16 w-16 shrink-0 ${skeleton}`} />
            <div className="flex-1 space-y-2">
              <div className={`h-3 w-4/5 ${skeleton}`} />
              <div className={`h-3 w-1/2 ${skeleton}`} />
            </div>
          </div>
        ))}
      </ListGroup>
    </main>
  );
}
