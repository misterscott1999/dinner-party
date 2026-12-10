import Link from "next/link";
import { requirePerson } from "@/lib/auth";
import { addDays, dayLabel, isIsoDate, today, weekLabel } from "@/lib/format";
import { getSetting, shoppingList, weekDays, type ShopItem } from "@/lib/plan";
import { ingredientQuery, searchLink } from "@/lib/walmart";
import { STOCK_LABEL, storeLookupDetailed, walmartApiReady, type WalmartItem } from "@/lib/walmart-api";
import { listPeople } from "@/lib/data";
import { addExtraAction, dinnerBoughtAction, inCartAction, qtyAction, removeExtraAction, toggleHaveAction } from "@/app/actions";
import { Empty, Icon, ListGroup, btnBig, btnText, btnTextMuted, btnTonal, iconBtn, input, listItem, textLink } from "@/components/ui";
import { LinkSpinner, SubmitButton } from "@/components/Pending";

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  await requirePerson();
  const { week: w } = await searchParams;
  const week = isIsoDate(w) ? w : today(); // first of the 7 days shown
  const meals = weekDays(week).filter((d) => d.meal);
  const items = shoppingList(week);
  const toGet = items.filter((i) => !i.have && !i.inCart);
  const inCart = items.filter((i) => !i.have && i.inCart);
  const have = items.filter((i) => i.have);
  const storeId = getSetting("walmart_store_id");
  const storeName = getSetting("walmart_store_name");
  const apiReady = walmartApiReady();
  const people = listPeople();
  const dinners = meals.map(({ date, meal }) => {
    const left = toGet.filter((i) => i.meals.some((m) => m.date === date)).length;
    const got = inCart.some((i) => i.meals.some((m) => m.date === date));
    return { date, title: meal!.recipe.title, left, got };
  });

  // Live price and stock at our store for everything we've picked a Walmart item for.
  // "gone": Walmart says the picked item doesn't exist right now, so the cart link will skip it.
  const { found: live, missing } = apiReady
    ? await storeLookupDetailed(toGet.concat(inCart).flatMap((i) => (i.product ? [i.product.itemId] : [])), storeId)
    : { found: new Map<string, WalmartItem>(), missing: new Set<string>() };
  const gone = (i: ShopItem) => !!i.product && missing.has(i.product.itemId);
  const picked = toGet.filter((i) => i.product);
  const total = picked.reduce((sum, i) => sum + (live.get(i.product!.itemId)?.price ?? 0) * i.qty, 0);
  const outOfStock = picked.filter((i) => live.get(i.product!.itemId)?.stock === "out");
  const goneItems = picked.filter(gone);

  const hidden = (i: ShopItem) => (
    <>
      <input type="hidden" name="week" value={week} />
      <input type="hidden" name="key" value={i.key} />
    </>
  );
  const pickHref = (i: ShopItem) => `/shop/pick?key=${encodeURIComponent(i.productKey)}&week=${week}&name=${encodeURIComponent(i.name)}`;

  const walmartBit = (i: ShopItem) => {
    if (i.product) {
      const l = live.get(i.product.itemId);
      const s = l ? STOCK_LABEL[l.stock] : null;
      return (
        <Link href={pickHref(i)} className={`state-layer mt-2 flex items-center gap-3 rounded-md p-2 ${gone(i) ? "bg-error-container text-on-error-container" : "bg-surface-container-high text-on-surface"}`}>
          {i.product.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={i.product.image} alt="" className="h-12 w-12 shrink-0 rounded-sm bg-white object-contain" loading="lazy" />
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-sm bg-surface-container-highest"><Icon name="shopping_basket" className="text-on-surface-variant" /></span>
          )}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-1 type-body-m">{i.product.label}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              {l?.price != null && <span className="type-title-s">${l.price.toFixed(2)}</span>}
              {(l?.size || i.product.size) && <span className="type-body-s text-on-surface-variant">{l?.size || i.product.size}</span>}
              {s && <span className={`inline-flex h-5 items-center rounded-xs px-1.5 type-label-s ${s.cls}`}>{s.text}</span>}
            </span>
            {gone(i) && (
              <span className="mt-1 flex items-start gap-1 type-label-m">
                <Icon name="warning" size={16} /> Walmart can’t find this item right now, so it won’t go in the cart. Tap to pick another.
              </span>
            )}
          </span>
          <span className="flex items-center gap-1 pr-1 type-label-l text-primary">Change <LinkSpinner /></span>
        </Link>
      );
    }
    return apiReady ? (
      <Link href={pickHref(i)} className={btnTonal}><Icon name="storefront" size={18} /> Pick at Walmart <LinkSpinner /></Link>
    ) : (
      <a href={searchLink(ingredientQuery(i.name))} target="_blank" rel="noreferrer" className={btnTonal}>
        Find at Walmart <Icon name="open_in_new" size={18} />
      </a>
    );
  };

  const stepper = "state-layer flex h-8 w-8 items-center justify-center rounded-full bg-surface-container-high text-on-surface disabled:opacity-40";

  const row = (i: ShopItem) => {
    const done = i.have || i.inCart;
    return (
      <div key={i.key} id={i.inCart ? undefined : i.key} className={`${listItem} flex-col gap-1 ${done ? "opacity-70" : ""}`}>
        <div className="flex items-start gap-2">
          {!i.have && (
            <form action={inCartAction} className="-my-2 -ml-3">
              {hidden(i)}
              <input type="hidden" name="inCart" value={i.inCart ? "0" : "1"} />
              {/* M3 checkbox: 18dp box in a 48dp target */}
              <SubmitButton
                className="state-layer flex h-12 w-12 items-center justify-center rounded-full text-primary"
                aria-label={i.inCart ? `Put ${i.name} back on the list` : `${i.name} is bought or in the cart`}
                title={i.inCart ? "Bought" : "Tap once it’s in the cart or bought"}
              >
                <span className={`flex h-[18px] w-[18px] items-center justify-center rounded-[2px] ${i.inCart ? "bg-primary text-on-primary" : "border-2 border-on-surface-variant"}`}>
                  {i.inCart && <Icon name="check" size={16} className="font-bold" />}
                </span>
              </SubmitButton>
            </form>
          )}
          <div className="min-w-0 flex-1">
            <p className={`type-title-m capitalize ${done ? "text-on-surface-variant line-through" : "text-on-surface"}`}>{i.name}</p>
            <p className="type-body-s text-on-surface-variant">
              {i.extraId ? (
                <>Extra{i.addedBy ? ` · added by ${people.find((p) => p.id === i.addedBy)?.name ?? "someone"}` : ""}</>
              ) : (
                <>
                  {i.amounts.length ? `${i.amounts.join(" + ")} · ` : ""}{i.meals.map((m) => m.title).join(", ")}
                  {i.staple ? " · pantry staple" : ""}
                </>
              )}
            </p>
          </div>
          {!done && (
            <div className="flex items-center gap-1">
              <form action={qtyAction}>
                {hidden(i)}
                <input type="hidden" name="qty" value={i.qty - 1} />
                <SubmitButton className={stepper} aria-label="Buy one less" disabled={i.qty <= 1}><Icon name="remove" size={18} /></SubmitButton>
              </form>
              <span className="w-6 text-center type-title-m" title="How many to get">{i.qty}</span>
              <form action={qtyAction}>
                {hidden(i)}
                <input type="hidden" name="qty" value={i.qty + 1} />
                <SubmitButton className={stepper} aria-label="Buy one more"><Icon name="add" size={18} /></SubmitButton>
              </form>
            </div>
          )}
        </div>
        {!done && i.product && walmartBit(i)}
        <div className={`flex flex-wrap items-center gap-1 ${i.have ? "" : "pl-7"}`}>
          {!done && !i.product && walmartBit(i)}
          {i.extraId ? (
            <form action={removeExtraAction}>
              <input type="hidden" name="id" value={i.extraId} />
              <SubmitButton className={btnTextMuted}>Remove</SubmitButton>
            </form>
          ) : !i.inCart && (
            <form action={toggleHaveAction}>
              {hidden(i)}
              <input type="hidden" name="have" value={i.have ? "0" : "1"} />
              <SubmitButton className={btnTextMuted}>{i.have ? "Need to buy it" : "Have it at home"}</SubmitButton>
            </form>
          )}
        </div>
      </div>
    );
  };

  // Anything that isn't for a dinner: chips, coffee beans, paper towels. Goes in the same Walmart cart.
  const addBox = (
    <form action={addExtraAction} id="extras" className="mt-4 scroll-mt-20 rounded-lg bg-surface-container-high p-3">
      <input type="hidden" name="week" value={week} />
      <label htmlFor="extra-name" className="mb-2 flex items-center gap-2 px-1 type-title-s text-on-surface"><Icon name="add_shopping_cart" size={20} /> Need anything else?</label>
      <div className="flex gap-2">
        <input id="extra-name" name="name" required maxLength={80} autoComplete="off" enterKeyHint="go" placeholder="Chips, coffee beans, paper towels…" className={`${input} min-w-0 flex-1`} />
        <SubmitButton className={`${btnBig} shrink-0`}>Add</SubmitButton>
      </div>
      {apiReady && <p className="mt-2 px-1 type-body-s text-on-surface-variant">You’ll pick it at Walmart next, unless you have before.</p>}
    </form>
  );

  const summary = "state-layer flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-full px-2 type-title-s text-on-surface-variant [&::-webkit-details-marker]:hidden";

  return (
    <main>
      <div className="mt-2 mb-1 flex items-center justify-between">
        <Link href={`/shop?week=${addDays(week, -7)}`} className={`${iconBtn} -ml-3`} aria-label="Earlier 7 days"><Icon name="chevron_left" /></Link>
        <div className="text-center">
          <h1 className="type-headline-s text-on-surface">Shopping</h1>
          <p className="type-body-m text-on-surface-variant">{week === today() ? "Next 7 days · " : ""}{weekLabel(week)}</p>
        </div>
        <Link href={`/shop?week=${addDays(week, 7)}`} className={`${iconBtn} -mr-3`} aria-label="Later 7 days"><Icon name="chevron_right" /></Link>
      </div>

      {meals.length === 0 && (
        <div className="mt-6">
          <Empty icon="shopping_cart">No dinners planned in these 7 days. <Link href={week === today() ? "/plan" : `/plan?week=${week}`} className={textLink}>Plan some</Link>, or add anything else you need below.</Empty>
        </div>
      )}

      {items.length > 0 && (
        <>
          <p className="mt-2 type-body-m text-on-surface-variant">
            {apiReady
              ? <>Tap <b>Pick at Walmart</b> once per ingredient; the app remembers it. Prices and stock are for {storeName || `store #${storeId}`}.</>
              : <>Tap <b>Find at Walmart</b>, add it to the cart there, then tick it here.</>}
          </p>

          {dinners.length > 0 && (
            <ListGroup className="mt-3">
              {dinners.map((m) => {
                const done = m.left === 0;
                return (
                  <div key={m.date} className={`${listItem} items-center gap-3 py-2`}>
                    <Icon name={done ? "check_circle" : "restaurant"} className={done ? "text-primary" : "text-on-surface-variant"} fill={done} />
                    <div className="min-w-0 flex-1">
                      <p className={`line-clamp-1 type-title-s ${done ? "text-on-surface-variant" : "text-on-surface"}`}>{m.title}</p>
                      <p className="type-body-s text-on-surface-variant">
                        {m.date === today() ? "Tonight" : m.date === addDays(today(), 1) ? "Tomorrow" : dayLabel(m.date).weekday} · {done ? "bought" : m.got ? `${m.left} still to get` : `${m.left} to get`}
                      </p>
                    </div>
                    <form action={dinnerBoughtAction}>
                      <input type="hidden" name="week" value={week} />
                      <input type="hidden" name="date" value={m.date} />
                      <input type="hidden" name="bought" value={done ? "0" : "1"} />
                      <SubmitButton className={done ? btnTextMuted : btnText}>{done ? "Put back on list" : "Already bought"}</SubmitButton>
                    </form>
                  </div>
                );
              })}
            </ListGroup>
          )}

          {picked.length > 0 && (
            <div className="mt-3 rounded-lg bg-surface-container-high p-4 text-on-surface">
              <p className="type-body-m"><span className="type-title-m">{picked.length} of {toGet.length}</span> picked · about <span className="type-title-m">${total.toFixed(2)}</span> at our Walmart</p>
              {goneItems.length > 0 && (
                <p className="mt-1 flex gap-1.5 type-body-m text-error"><Icon name="warning" size={18} />Walmart can’t find: {goneItems.map((i) => i.name).join(", ")}. {goneItems.length > 1 ? "They" : "It"} won’t go in the cart; tap to pick something else.</p>
              )}
              {outOfStock.length > 0 && (
                <p className="mt-1 flex gap-1.5 type-body-m text-error"><Icon name="warning" size={18} />Out at our store: {outOfStock.map((i) => i.name).join(", ")}. Tap one to pick something else.</p>
              )}
            </div>
          )}

          {addBox}

          <h2 className="mt-6 mb-2 type-title-m font-bold">To get ({toGet.length})</h2>
          <ListGroup>{toGet.map(row)}</ListGroup>
          {toGet.length === 0 && <Empty icon="check_circle">{inCart.length ? "Everything’s bought or in the cart." : "We have everything!"}</Empty>}

          {toGet.length > 0 && (
            <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-10 mt-5">
              <Link href={`/shop/send?week=${week}`} className={`${btnBig} w-full shadow-elev-3`}>
                <Icon name="add_shopping_cart" /> Send to Walmart cart{picked.length > goneItems.length ? ` · ${picked.length - goneItems.length} ready` : ""} <LinkSpinner className="h-4 w-4" />
              </Link>
            </div>
          )}

          {inCart.length > 0 && (
            <details className="mt-6" open={toGet.length === 0}>
              <summary className={summary}><Icon name="check_circle" size={20} /> Bought or in the cart ({inCart.length})</summary>
              <ListGroup className="mt-2">{inCart.map(row)}</ListGroup>
            </details>
          )}

          {have.length > 0 && (
            <details className="mt-4">
              <summary className={summary}><Icon name="home" size={20} /> Have at home ({have.length})</summary>
              <ListGroup className="mt-2">{have.map(row)}</ListGroup>
            </details>
          )}
        </>
      )}

      {items.length === 0 && addBox}
    </main>
  );
}
