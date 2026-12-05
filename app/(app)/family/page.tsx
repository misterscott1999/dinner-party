import { requirePerson } from "@/lib/auth";
import { listPeople } from "@/lib/data";
import { getSetting, defaultHeadcount } from "@/lib/plan";
import { storePage } from "@/lib/walmart";
import { backupNowAction, savePeopleAction, saveSettingsAction, signOutAction } from "@/app/actions";
import { backupDirs, lastBackup, localBackups } from "@/lib/backup";
import { SubmitButton } from "@/components/Pending";
import { Avatar, Icon, Notice, PageTitle, btn, btnGhost, card, input, label, textLink } from "@/components/ui";

export default async function FamilyPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; backup?: string }> }) {
  await requirePerson();
  const { saved, error, backup } = await searchParams;
  const last = lastBackup();
  const kept = localBackups().length;
  const when = last ? new Date(last.at).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  const hasSpoonKey = getSetting("spoonacular_key").length > 0;
  const people = listPeople();
  const storeId = getSetting("walmart_store_id");
  return (
    <main>
      <PageTitle back="/lists">Family</PageTitle>
      {saved && <Notice tone="ok" className="mb-4">Saved.</Notice>}
      {error === "spoonacular" && <Notice tone="error" className="mb-4">That doesn’t look like a Spoonacular key (it’s letters and numbers only), so it wasn’t saved.</Notice>}
      <form action={savePeopleAction} className="space-y-3">
        {people.map((p) => (
          <div key={p.id} className="flex items-center gap-3 rounded-lg bg-surface-container-lowest p-3">
            <Avatar person={p} />
            <input name={`emoji-${p.id}`} defaultValue={p.emoji} aria-label={`${p.name}'s emoji`} className={`${input} w-16! text-center`} />
            <input name={`name-${p.id}`} defaultValue={p.name} aria-label="Name" className={input} />
          </div>
        ))}
        <button className={`${btn} w-full`}>Save names</button>
      </form>

      <h2 className="mt-10 mb-3 type-title-l text-on-surface">Walmart &amp; planning</h2>
      <form action={saveSettingsAction} className={`${card} space-y-4`}>
        <div>
          <label className={label} htmlFor="storeName">Our Walmart</label>
          <input id="storeName" name="storeName" defaultValue={getSetting("walmart_store_name")} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="storeId">Store number</label>
          <input id="storeId" name="storeId" inputMode="numeric" defaultValue={storeId} className={input} />
          <p className="mt-1 type-body-s text-on-surface-variant">
            The number in the store’s web address, e.g. walmart.com/store/<b>1234</b>.{" "}
            <a href={storePage(storeId)} target="_blank" rel="noreferrer" className={textLink}>Check store</a>
          </p>
        </div>
        <div>
          <label className={label} htmlFor="defaultHeadcount">Usual number of guests</label>
          <input id="defaultHeadcount" name="defaultHeadcount" type="number" min={1} max={20} defaultValue={defaultHeadcount()} className={input} />
        </div>
        <div id="discover">
          <label className={label} htmlFor="spoonacularKey">Spoonacular key (for Discover)</label>
          <input id="spoonacularKey" name="spoonacularKey" type="password" autoComplete="off" placeholder={hasSpoonKey ? "Saved (leave blank to keep it)" : "Paste the key from spoonacular.com"} className={input} />
          {hasSpoonKey && (
            <label className="mt-1 flex min-h-12 items-center gap-3 type-body-m text-on-surface-variant">
              <input type="checkbox" name="removeSpoonacular" className="h-5 w-5 accent-primary" /> Remove the saved key
            </label>
          )}
        </div>
        <button className={`${btn} w-full`}>Save</button>
      </form>

      <h2 id="backups" className="mt-10 mb-3 type-title-l text-on-surface">Backups</h2>
      <div className={`${card} space-y-3`}>
        {backup && last && !last.error && <Notice tone="ok">Backed up just now.</Notice>}
        {last?.error && <Notice tone="error">The last backup had a problem: {last.error}</Notice>}
        <p className="type-body-m text-on-surface">
          {last ? <>Last backup: <b>{when}</b> ({Math.max(1, Math.round(last.bytes / 1024))} KB).</> : "No backup yet."}{" "}
          Every night after 3 a.m. the app saves a copy of everything (recipes, plans, reviews, wish lists) and keeps the newest 30.
        </p>
        <ul className="space-y-1 type-body-s text-on-surface-variant">
          {backupDirs().map((d, i) => (
            <li key={d} className="break-all">{i === 0 ? `On this PC (${kept} kept): ` : "Also copied to: "}{d}</li>
          ))}
        </ul>
        <form action={backupNowAction}>
          <SubmitButton className={`${btnGhost} w-full`}>Back up now</SubmitButton>
        </form>
      </div>

      <form action={signOutAction} className="mt-10">
        <button className={`${btnGhost} w-full`}><Icon name="close" size={18} /> Sign this phone out</button>
      </form>
    </main>
  );
}
