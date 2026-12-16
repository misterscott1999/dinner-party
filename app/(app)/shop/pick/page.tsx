import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import { isIsoDate } from "@/lib/format";
import { getProduct, getSetting } from "@/lib/plan";
import { ingredientQuery, searchLink } from "@/lib/walmart";
import { STOCK_LABEL, searchProducts, storeLookupDetailed, walmartApiReady, type WalmartItem } from "@/lib/walmart-api";
import { forgetProductAction, pickProductAction } from "@/app/actions";
import { Empty, Icon, ListGroup, backLink, btn, btnTextMuted, btnText, listItem } from "@/components/ui";
import { LinkSpinner, SubmitButton, WalmartSearch } from "@/components/Pending";

type Props = { searchParams: Promise<{ key?: string; week?: string; name?: string; q?: string }> };

// "Ours": a selected-looking tonal pill, so the current pick reads as chosen, not as a button to press.
const ourChip = "state-layer inline-flex h-10 items-center gap-1 rounded-full bg-gf-ok-container px-4 type-label-l text-on-gf-ok-container";

const money = (n: number | null) => (n == null ? "" : `$${n.toFixed(2)}`);

function ProductCard({ item, href, children, below }: { item: WalmartItem; href?: string; children?: React.ReactNode; below?: React.ReactNode }) {
  const s = STOCK_LABEL[item.stock];
  const photo = item.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.image} alt="" className="h-16 w-16 shrink-0 rounded-sm bg-white object-contain" loading="lazy" />
  ) : (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-sm bg-surface-container-highest"><Icon name="shopping_basket" className="text-on-surface-variant" /></div>
  );
  const text = (
    <>
      <p className="line-clamp-3 type-body-m text-on-surface">{item.name}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        {item.price != null && <span className="type-title-m">{money(item.price)}</span>}
        {item.size && <span className="type-body-s text-on-surface-variant">{item.size}</span>}
        <span className={`inline-flex h-5 items-center rounded-xs px-1.5 type-label-s ${s.cls}`}>{s.text}</span>
      </p>
      {item.servings && <p className="mt-1 flex items-center gap-1 type-label-m text-on-surface-variant"><Icon name="restaurant" size={14} /> {item.servings}</p>}
      {item.seller ? (
        <p className="mt-1 flex items-start gap-1 type-label-m text-on-surface-variant"><Icon name="storefront" size={14} className="mt-0.5" /> Sold by {item.seller}, not Walmart · ships separately</p>
      ) : !item.pickup && item.stock !== "unknown" ? (
        <p className="mt-1 flex items-start gap-1 type-label-m text-on-surface-variant"><Icon name="storefront" size={14} className="mt-0.5" /> Online only · ships separately</p>
      ) : null}
    </>
  );
  return (
    <div className={`${listItem} flex-col gap-2`}>
    <div className="flex items-center gap-3">
      {href ? (
        <Link href={href} className="flex min-w-0 flex-1 items-center gap-3" aria-label={`More about ${item.name}`}>
          {photo}
          <div className="min-w-0 flex-1">
            {text}
            <p className="mt-1 flex items-center gap-1.5 type-label-m text-primary">Bigger photo &amp; details <LinkSpinner /></p>
          </div>
        </Link>
      ) : (
        <>
          {photo}
          <div className="min-w-0 flex-1">{text}</div>
        </>
      )}
      {children}
    </div>
    {below}
    </div>
  );
}

export default async function PickProductPage({ searchParams }: Props) {
  await requirePerson();
  const sp = await searchParams;
  const key = sp.key ?? "";
  const week = isIsoDate(sp.week) ? sp.week : "";
  const name = sp.name || key;
  const q = (sp.q ?? ingredientQuery(name)).trim();
  const storeId = getSetting("walmart_store_id");
  const storeName = getSetting("walmart_store_name");
  const back = week ? `/shop?week=${week}#${encodeURIComponent(key)}` : "/shop";

  const ready = walmartApiReady();
  const current = key ? getProduct(key) : null;
  const currentLookup = current && ready ? await storeLookupDetailed([current.itemId], storeId) : null;
  const currentLive = current ? currentLookup?.found.get(current.itemId) : undefined;
  const currentGone = !!current && !!currentLookup?.missing.has(current.itemId);
  const results = ready && q ? await searchProducts(q, storeId) : null;

  const detail = (id: string) =>
    `/shop/pick/item?${new URLSearchParams({ id, key, week, name, q }).toString()}`;

  const hidden = (
    <>
      <input type="hidden" name="key" value={key} />
      <input type="hidden" name="week" value={week} />
    </>
  );

  return (
    <main>
      <Link href={back} className={backLink}><Icon name="arrow_back" size={20} /> Shopping list <LinkSpinner /></Link>
      <h1 className="mt-1 type-headline-m text-on-surface capitalize">{name}</h1>
      <p className="mt-1 type-body-m text-on-surface-variant">Pick the Walmart item we usually buy. Prices and stock are for {storeName || `store #${storeId}`}.</p>

      {current && (
        <section className="mt-4">
          <h2 className="mb-2 type-title-m font-bold">Our usual</h2>
          <ListGroup><ProductCard
            item={
              currentLive
                ? { ...currentLive, image: current.image || currentLive.image }
                : { itemId: current.itemId, name: current.label, size: current.size, image: current.image, bigImage: "", price: null, stock: currentGone ? "out" : "unknown", servings: "", about: "", seller: "", pickup: true, packs: 1 }
            }
            href={detail(current.itemId)}
          >
            <form action={forgetProductAction}>
              {hidden}
              <SubmitButton className={`${btnTextMuted} -mr-2`}>Forget</SubmitButton>
            </form>
          </ProductCard></ListGroup>
          {currentGone && (
            <p className="mt-2 flex gap-1.5 type-body-m text-error">
              <Icon name="warning" size={18} />Walmart can’t find this item right now, so it won’t go in the cart. Pick another below.
            </p>
          )}
        </section>
      )}

      <WalmartSearch key={q} itemKey={key} week={week} name={name} q={q} />

      {!ready ? (
        <p className="mt-4 flex gap-3 rounded-lg bg-gf-swap-container p-4 type-body-m text-on-gf-swap-container">
          <Icon name="warning" />
          <span>Walmart search isn’t set up on this computer yet.{" "}
          <a href={searchLink(q)} target="_blank" rel="noreferrer" className="font-medium underline">Search walmart.com</a></span>
        </p>
      ) : results === null ? (
        <p className="mt-4 flex gap-3 rounded-lg bg-gf-swap-container p-4 type-body-m text-on-gf-swap-container">
          <Icon name="warning" />
          <span>Walmart didn’t answer just now. Try again in a minute, or{" "}
          <a href={searchLink(q)} target="_blank" rel="noreferrer" className="font-medium underline">search walmart.com</a></span>
        </p>
      ) : (
        <>
        <ListGroup className="mt-4">
          {results.map((item) => (
              <ProductCard key={item.itemId} item={item} href={detail(item.itemId)} below={item.options && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="type-label-m text-on-surface-variant">Sizes:</span>
                  {item.options.map((o) => {
                    const ours = current?.itemId === o.itemId;
                    const shown = o.itemId === item.itemId;
                    return (
                      <form key={o.itemId} action={pickProductAction}>
                        {hidden}
                        <input type="hidden" name="itemId" value={o.itemId} />
                        <input type="hidden" name="label" value={o.name} />
                        <input type="hidden" name="size" value={o.size} />
                        <input type="hidden" name="image" value={o.image || item.image} />
                        <SubmitButton
                          disabled={o.stock === "out"}
                          title={`Use ${o.name}`}
                          className={`state-layer inline-flex h-8 items-center gap-1 rounded-sm px-2.5 type-label-l disabled:opacity-40 ${
                            ours ? "bg-gf-ok-container text-on-gf-ok-container" : shown ? "bg-secondary-container text-on-secondary-container" : "text-on-surface-variant ring-1 ring-inset ring-outline-variant"
                          }`}
                        >
                          {ours && <Icon name="check" size={16} />}
                          {o.option}{o.price != null ? ` · ${money(o.price)}` : ""}{o.stock === "out" ? " · out" : ""}
                        </SubmitButton>
                      </form>
                    );
                  })}
                </div>
              )}>
                <form action={pickProductAction}>
                  {hidden}
                  <input type="hidden" name="itemId" value={item.itemId} />
                  <input type="hidden" name="label" value={item.name} />
                  <input type="hidden" name="size" value={item.size} />
                  <input type="hidden" name="image" value={item.image} />
                  <SubmitButton className={current?.itemId === item.itemId ? ourChip : btn}>
                    {current?.itemId === item.itemId ? <><Icon name="check" size={18} /> Ours</> : "Use"}
                  </SubmitButton>
                </form>
              </ProductCard>
          ))}
        </ListGroup>
        {results.length === 0 && <Empty icon="search">No Walmart results for “{q}”. Try a simpler word.</Empty>}
        </>
      )}

      <p className="mt-4 px-2 text-center type-body-s text-on-surface-variant">
        Not the size you want? Find it on walmart.com, tap Share, copy the link and paste it in the search box above.
      </p>
      <p className="mt-2 text-center">
        <a href={searchLink(q)} target="_blank" rel="noreferrer" className={btnText}>Search walmart.com instead <Icon name="open_in_new" size={18} /></a>
      </p>
    </main>
  );
}
