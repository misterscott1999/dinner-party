import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import { isIsoDate } from "@/lib/format";
import { getProduct, getSetting } from "@/lib/plan";
import { STOCK_LABEL, storeLookupDetailed, walmartApiReady } from "@/lib/walmart-api";
import { pickProductAction } from "@/app/actions";
import { Empty, Icon, backLink, btnBig, btnGhost } from "@/components/ui";
import { LinkSpinner, SubmitButton } from "@/components/Pending";

type Props = { searchParams: Promise<{ id?: string; key?: string; week?: string; name?: string; q?: string }> };

/** One Walmart product, big: photo, size, how many it feeds, description, and "Use this". */
export default async function PickItemPage({ searchParams }: Props) {
  await requirePerson();
  const sp = await searchParams;
  const id = /^\d{5,15}$/.test(sp.id ?? "") ? sp.id! : "";
  const key = sp.key ?? "";
  const week = isIsoDate(sp.week) ? sp.week : "";
  const name = sp.name || key;
  const q = sp.q ?? "";
  const storeId = getSetting("walmart_store_id");
  const storeName = getSetting("walmart_store_name");
  const back = `/shop/pick?${new URLSearchParams({ key, week, name, q }).toString()}`;

  const looked = id && walmartApiReady() ? await storeLookupDetailed([id], storeId) : null;
  const item = looked?.found.get(id);
  const gone = !!looked?.missing.has(id);
  const isOurs = !!key && getProduct(key)?.itemId === id;

  return (
    <main>
      <Link href={back} className={backLink}><Icon name="arrow_back" size={20} /> Back to results <LinkSpinner /></Link>

      {!item ? (
        <div className="mt-4">
          <Empty icon="warning">
            {gone
              ? "Walmart can’t find this item right now (it may be sold out or no longer sold), so it won’t go in the cart. Go back and pick another."
              : "Couldn’t load that item from Walmart just now."}
          </Empty>
        </div>
      ) : (
        <>
          {item.bigImage || item.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.bigImage || item.image}
              alt={item.name}
              className="mt-2 aspect-square w-full rounded-xl bg-white object-contain p-3"
            />
          ) : null}

          <h1 className="mt-4 type-headline-s text-on-surface">{item.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {item.price != null && <span className="type-headline-s text-on-surface">${item.price.toFixed(2)}</span>}
            <span className={`inline-flex h-6 items-center rounded-sm px-2 type-label-m ${STOCK_LABEL[item.stock].cls}`}>
              {STOCK_LABEL[item.stock].text}
            </span>
          </div>
          <p className="mt-1 type-body-m text-on-surface-variant">Price and stock at {storeName || `store #${storeId}`}</p>

          <dl className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-md bg-surface-container-high p-3">
              <dt className="type-label-m text-on-surface-variant">Size</dt>
              <dd className="mt-0.5 type-title-m text-on-surface">{item.size || "Not listed"}</dd>
            </div>
            <div className="rounded-md bg-surface-container-high p-3">
              <dt className="type-label-m text-on-surface-variant">Feeds</dt>
              <dd className="mt-0.5 type-title-m text-on-surface">{item.servings || "Not listed"}</dd>
            </div>
          </dl>
          {item.servings.includes("(label)") && (
            <p className="mt-2 type-body-s text-on-surface-variant">
              “Label” servings come from the nutrition label and are often smaller than a dinner-size portion.
            </p>
          )}

          {item.about && <p className="mt-4 type-body-m text-on-surface">{item.about}</p>}

          {key && (
            <form action={pickProductAction} className="mt-5">
              <input type="hidden" name="key" value={key} />
              <input type="hidden" name="week" value={week} />
              <input type="hidden" name="itemId" value={item.itemId} />
              <input type="hidden" name="label" value={item.name} />
              <input type="hidden" name="size" value={item.size} />
              <input type="hidden" name="image" value={item.image} />
              <SubmitButton className={`${btnBig} w-full`} disabled={isOurs}>
                {isOurs ? <><Icon name="check_circle" fill /> This is our usual</> : `Use this for ${name}`}
              </SubmitButton>
            </form>
          )}
          <a
            href={`https://www.walmart.com/ip/${item.itemId}`}
            target="_blank"
            rel="noreferrer"
            className={`${btnGhost} mt-2 w-full`}
          >
            See it on walmart.com <Icon name="open_in_new" size={18} />
          </a>
        </>
      )}
    </main>
  );
}
