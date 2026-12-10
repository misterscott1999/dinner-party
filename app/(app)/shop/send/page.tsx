import Link from "next/link";
import { headers } from "next/headers";
import { requirePerson } from "@/lib/auth";
import { isIsoDate, today, weekLabel } from "@/lib/format";
import { getSetting, shoppingList } from "@/lib/plan";
import { cartLink } from "@/lib/walmart";
import { storeLookupDetailed, walmartApiReady } from "@/lib/walmart-api";
import { Icon, backLink } from "@/components/ui";
import ShareLink from "./ShareLink";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default async function SendPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  await requirePerson();
  const { week: w } = await searchParams;
  const week = isIsoDate(w) ? w : today();
  const toGet = shoppingList(week).filter((i) => !i.have && !i.inCart);
  const storeId = getSetting("walmart_store_id");
  const storeName = getSetting("walmart_store_name");
  // Picks Walmart can't find right now would be skipped by the cart link without a word: list them to find instead.
  const { missing } = walmartApiReady()
    ? await storeLookupDetailed(toGet.flatMap((i) => (i.product ? [i.product.itemId] : [])), storeId)
    : { missing: new Set<string>() };
  const gone = toGet.filter((i) => i.product && missing.has(i.product.itemId));
  const picked = toGet.filter((i) => i.product && !missing.has(i.product.itemId));
  const unpicked = toGet.filter((i) => !picked.includes(i));

  // Link back to this app's checklist, on whatever address this phone used (home Wi-Fi or the Tailscale address).
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const appUrl = `${proto}://${host}/shop?week=${week}`;

  const cart = picked.length ? cartLink(picked.map((i) => ({ itemId: i.product!.itemId, qty: i.qty })), storeId) : null;
  const count = picked.reduce((n, i) => n + i.qty, 0);
  const bullet = (i: (typeof toGet)[number]) => `• ${cap(i.name)}${i.qty > 1 ? ` × ${i.qty}` : ""}`;

  const parts = [`Groceries for ${weekLabel(week)}`];
  if (cart) parts.push(`Tap to put ${count} item${count === 1 ? "" : "s"} in your Walmart cart:\n${cart}`);
  if (unpicked.length) parts.push(`${cart ? "Still to find" : "To get"} (${unpicked.length}):\n${unpicked.map(bullet).join("\n")}\n\nChecklist in Dinner Party: ${appUrl}`);
  const message = parts.join("\n\n");

  return (
    <main>
      <Link href={`/shop?week=${week}`} className={backLink}><Icon name="arrow_back" size={20} /> Shopping list</Link>
      <h1 className="mt-1 type-headline-m text-on-surface">Send to Walmart cart</h1>
      <p className="mt-1 type-body-m text-on-surface-variant">{week === today() ? "Next 7 days · " : ""}{weekLabel(week)} · {storeName || `store #${storeId}`}</p>

      {toGet.length === 0 ? (
        <p className="mt-5 flex gap-3 rounded-lg bg-gf-ok-container p-4 type-body-m text-on-gf-ok-container"><Icon name="check_circle" />Everything is in the cart or at home already.</p>
      ) : (
        <div className="mt-5 rounded-xl bg-surface-container-lowest p-5">
          {gone.length > 0 && (
            <div className="mb-4 flex gap-2 rounded-md bg-error-container p-3 type-body-m text-on-error-container">
              <Icon name="warning" size={20} />
              <p>
                Walmart can’t find {gone.map((i) => i.product!.label).join(", ")} right now, so {gone.length > 1 ? "they’re" : "it’s"} left out of the cart link and listed below to find instead.{" "}
                <Link href={`/shop?week=${week}`} className="underline">Pick another</Link>
              </p>
            </div>
          )}
          {cart ? (
            <>
              <p className="type-title-m text-on-surface">{count} item{count === 1 ? " goes" : "s go"} straight into a Walmart cart</p>
              <p className="mt-1 type-body-m text-on-surface-variant">
                Whoever opens the link while signed in to Walmart gets the items in <b>their</b> cart for pickup or delivery. Use it on this phone, or share it with whoever is ordering. Nothing is ordered until checkout.
              </p>
              <ul className="mt-3 divide-y divide-outline-variant type-body-m text-on-surface">
                {picked.map((i) => (
                  <li key={i.key} className="flex justify-between gap-3 py-2">
                    <span>{i.product!.label}</span>
                    <span className="type-title-s whitespace-nowrap">× {i.qty}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="type-body-m text-on-surface-variant">
              Nothing has a Walmart item picked yet, so this sends the list. Pick items on the shopping list and next time they go straight into the cart.
            </p>
          )}

          {unpicked.length > 0 && (
            <div className="mt-4">
              <p className="type-title-m text-on-surface">{cart ? "Not picked yet, find these in Walmart" : "The list"} ({unpicked.length})</p>
              <pre className="mt-2 rounded-md bg-surface-container-high p-3 font-sans type-body-m whitespace-pre-wrap text-on-surface">{unpicked.map(bullet).join("\n")}</pre>
            </div>
          )}

          <ShareLink
            message={message}
            openUrl={cart ?? appUrl}
            openLabel={cart ? "Add to my Walmart cart" : "Open the list"}
            openIsCart={!!cart}
            sent={cart ? { week, keys: picked.map((i) => i.key) } : undefined}
          />
          {cart && (
            <p className="mt-3 type-body-s text-on-surface-variant">
              Once the link is opened or shared, those items come off the shopping list, so only new dinners show up next time.
            </p>
          )}
        </div>
      )}
    </main>
  );
}
