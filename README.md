<img width="1179" height="2556" alt="IMG_1119" src="https://github.com/user-attachments/assets/07a552ea-756c-41f6-abad-a0a818910742" />
<img width="1179" height="2556" alt="IMG_1118" src="https://github.com/user-attachments/assets/aa0b44d1-9a1b-4bc6-8bf7-8ebc0981d236" />
<img width="1179" height="2556" alt="IMG_1117" src="https://github.com/user-attachments/assets/5481d3bf-0730-4e4a-997c-61ccea7bd915" />
# Dinner Party

A family dinner app: recipes, "shortcut suppers" (dinners put together from store-bought shortcuts; called combos in the code), wish lists, a weekly planner with guest counts, a Walmart shopping list that drops into anyone’s Walmart cart, and after-dinner reviews.

# Experience
<img width="250" alt="IMG_1111" src="https://github.com/user-attachments/assets/b668b114-6c22-4179-b4dc-516d7c4741d3" />
<img width="250" alt="IMG_1112" src="https://github.com/user-attachments/assets/8308e485-5917-45c7-8743-8dc9431fb7c6" />
<img width="250" alt="IMG_1113" src="https://github.com/user-attachments/assets/1ea7f5a4-2e5e-48fb-9233-98e534143b5f" />
<img width="250" alt="IMG_1114" src="https://github.com/user-attachments/assets/99b0595b-cc35-4c06-bb98-d78fd76a4dee" />
<img width="250" alt="IMG_1115" src="https://github.com/user-attachments/assets/2999f2af-50b3-474b-9de9-64da995d6207" />
<img width="250" alt="IMG_1116" src="https://github.com/user-attachments/assets/cd8c39c6-2896-49f3-aca2-19d6ad13b5d3" />
<img width="250" alt="IMG_1117" src="https://github.com/user-attachments/assets/301ae9c4-614b-4b7a-bb2c-9b495d167441" />
<img width="250" alt="IMG_1118" src="https://github.com/user-attachments/assets/83d6178f-3e74-45a2-baa9-b32350e3cb19" />
<img width="250" alt="IMG_1119" src="https://github.com/user-attachments/assets/ac5b90cb-bd88-4acf-9d2e-d867dac566dd" />




It runs on this computer. Open it in a phone's browser and "Add to Home Screen" to install it like an app:

- Anywhere: `https://<pc-name>.<tailnet>.ts.net` (Tailscale Funnel → port 3000)
- Home Wi-Fi: `http://<this-PC's-IP>:3000`

## Running it

The **"Dinner Party" scheduled task** starts the app (`scripts/start-server.cmd`) when you sign in to Windows, and the script restarts the app within 5 seconds if it stops. Logs go to `data/server.log`. Tailscale starts with Windows on its own and keeps Funnel on.

After changing code:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\rebuild.ps1
```

It stops the task, its restart loop and the server, builds, starts the task again, and waits until the app answers.

- First-time setup: copy `.env.example` to `.env.local` and fill it in, then `npm install`, `npm run build`, then `powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1` (no admin needed).
- Funnel: `tailscale funnel --bg 3000` to turn on, `tailscale funnel --https=443 off` to take the app off the internet.
- Walmart API credentials live in `data/walmart/` (Consumer ID, key version, private key; git-ignored).
- Claude features use Claude Code on this PC, signed in to your Claude account (no API key). The app finds `claude.exe` itself (`CLAUDE_BIN`, `~/.local/bin`, PATH, or the copy bundled with the Claude desktop app). Claude runs with no tools, so text from the internet can't make it do anything. Limits: 2 at once, 60 an hour.
- Discover needs a free Spoonacular key, pasted in Family & settings.

- The family password lives in `.env.local` (`FAMILY_PASSWORD=…`, not case-sensitive). Changing it signs every phone out.
- Data is one SQLite file in `data/family.db` (git-ignored).
- **Backups:** every night after 3 a.m. (or once the PC is on, if it was off then) the app copies the database to `data/backups/family-YYYY-MM-DD.db`, and to `BACKUP_DIR` from `.env.local` if set (a OneDrive folder here), keeping the newest 30 in each. Family & settings shows the last backup and has **Back up now**. The Walmart key and `.env.local` are not in the backup: keep your own copy of those.
- **Restoring a backup:** stop the app (`Stop-ScheduledTask "Dinner Party"`, then end the node process on port 3000, or run the first lines of `scripts/rebuild.ps1`), delete `data/family.db-wal` and `data/family.db-shm`, copy the backup over `data/family.db`, then `Start-ScheduledTask "Dinner Party"`.
- For development with live reload: `npm run dev`.
- New app icons: `node scripts/make-icons.mjs`.

## What's where

- `app/(app)/…` – the screens (home, recipes, combos, recipe detail, add/import, review, wish lists, family).
- `app/actions.ts` – every form submission (server actions).
- `lib/db.ts` – database + migrations (seeds the family from `FAMILY_MEMBERS` and the starter combos).
- `lib/starter-combos.ts` – the starter library of shortcut suppers.
- `components/CookMode.tsx` + `app/cook/[id]/` – Cook Mode: one big step at a time, screen kept on, amounts scaled to the headcount, step timers, hands-free voice.
- `lib/backup.ts` + `instrumentation*.ts` – the nightly backup.
- `lib/gluten.ts` – gluten flags (easy swap / hard to swap / check label).
- `lib/importer.ts` – reads recipe pages via their schema.org Recipe data.
- `lib/ingredients.ts` – parses, scales and merges ingredient lines for the shopping list.
- `lib/plan.ts` – week plan, headcounts, shopping list state, pantry staples, settings.
- `lib/walmart.ts` – Walmart add-to-cart link and search links (store set in Family & settings).
- `lib/walmart-api.ts` – signed calls to Walmart's product API: search, and price/stock at our store (cached).
- `lib/claude.ts` – runs Claude Code headless (no tools, structured JSON answers).
- `lib/suggest.ts` – "Build a shortcut supper" and "5 more like this" ideas (`app/(app)/combos/build`, `combos/inbox`).
- `lib/extract.ts` – Claude reads a recipe from a video caption, pasted text or screenshots (Add › Link / Screenshot).
- `lib/spoonacular.ts` – Discover search: the "Discover new" tab on Recipes (`components/DiscoverResults.tsx`), preview at `app/(app)/recipes/discover/[id]`.
- `app/(app)/shop/pick` – pick "our usual" Walmart item for an ingredient; picked items go straight into the Walmart cart link. Tap a result (`shop/pick/item`) for a big photo, size and servings.

## Milestones

1. ✅ Password + avatars, recipe box + link import, starter combos, wish lists, after-dinner review.
2. ✅ Weekly planner with headcounts, shopping list + pantry, Walmart add-to-cart link.
3. ✅ Claude features: Build a shortcut supper, "5 more like this", video/screenshot import; Spoonacular Discover.
4. ✅ Cook Mode, nightly backup, auto-start with Windows.
5. ✅ Access away from home (Tailscale Funnel).
