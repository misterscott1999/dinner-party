import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { STARTER_COMBOS } from "./starter-combos";
import { analyzeGluten } from "./gluten";

export const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");

declare global {
  var __familyDb: DatabaseSync | undefined;
}

export function db(): DatabaseSync {
  if (!globalThis.__familyDb) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const d = new DatabaseSync(path.join(DATA_DIR, "family.db"));
    d.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
    migrate(d);
    globalThis.__familyDb = d;
  }
  return globalThis.__familyDb;
}

const MIGRATIONS: ((d: DatabaseSync) => void)[] = [
  (d) => {
    d.exec(`
      CREATE TABLE people (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        emoji TEXT NOT NULL,
        color TEXT NOT NULL,
        sort INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE recipes (
        id INTEGER PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('recipe','combo')),
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        source_url TEXT,
        video_url TEXT,
        image_url TEXT,
        servings INTEGER,
        minutes INTEGER,
        ingredients TEXT NOT NULL DEFAULT '[]',
        steps TEXT NOT NULL DEFAULT '[]',
        components TEXT NOT NULL DEFAULT '[]',
        how TEXT NOT NULL DEFAULT '',
        protein TEXT NOT NULL DEFAULT '',
        starch TEXT NOT NULL DEFAULT '',
        veggies TEXT NOT NULL DEFAULT '[]',
        project_meal INTEGER NOT NULL DEFAULT 0,
        gf_status TEXT NOT NULL DEFAULT 'ok',
        gf_flags TEXT NOT NULL DEFAULT '[]',
        gf_note TEXT NOT NULL DEFAULT '',
        added_by INTEGER REFERENCES people(id) ON DELETE SET NULL,
        origin TEXT NOT NULL DEFAULT 'manual',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE person_marks (
        person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
        recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK (kind IN ('want','fav')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (person_id, recipe_id, kind)
      );
      CREATE TABLE reviews (
        id INTEGER PRIMARY KEY,
        recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
        stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
        bucket TEXT NOT NULL CHECK (bucket IN ('repeat','tweak','never')),
        note TEXT NOT NULL DEFAULT '',
        person_id INTEGER REFERENCES people(id) ON DELETE SET NULL,
        cooked_on TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX reviews_recipe ON reviews(recipe_id, cooked_on);
    `);

    // The family comes from FAMILY_MEMBERS in .env.local (comma separated), read on first run only.
    const addPerson = d.prepare("INSERT INTO people (name, emoji, color, sort) VALUES (?, ?, ?, ?)");
    const looks: [string, string][] = [
      ["🧑‍🍳", "#ea580c"], ["🌻", "#ca8a04"], ["🦋", "#9333ea"], ["🍳", "#2563eb"], ["🚀", "#059669"],
      ["🌮", "#db2777"], ["🐢", "#0d9488"], ["🎸", "#4f46e5"],
    ];
    const names = (process.env.FAMILY_MEMBERS ?? "").split(",").map((n) => n.trim()).filter(Boolean).slice(0, 12);
    (names.length ? names : ["Grown-up", "Kid"]).forEach((name, i) => addPerson.run(name, ...looks[i % looks.length], i));

    const addCombo = d.prepare(`
      INSERT INTO recipes (kind, title, components, how, minutes, protein, starch, veggies,
                           gf_status, gf_flags, gf_note, origin, servings)
      VALUES ('combo', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'starter', 5)`);
    for (const c of STARTER_COMBOS) {
      const gf = analyzeGluten(c.components);
      addCombo.run(
        c.title, JSON.stringify(c.components), c.how, c.minutes, c.protein, c.starch,
        JSON.stringify(c.veggies), gf.status, JSON.stringify(gf.flags), c.gfNote ?? "",
      );
    }
  },
  // Milestone 2: weekly planner, shopping list, pantry, Walmart products, settings
  (d) => {
    d.exec(`
      CREATE TABLE plan_meals (
        date TEXT PRIMARY KEY,
        recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
        headcount INTEGER NOT NULL DEFAULT 5
      );
      CREATE TABLE products (
        key TEXT PRIMARY KEY,
        item_id TEXT NOT NULL,
        label TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE pantry_staples (key TEXT PRIMARY KEY);
      CREATE TABLE shop_state (
        week TEXT NOT NULL,
        key TEXT NOT NULL,
        have INTEGER,
        qty INTEGER,
        PRIMARY KEY (week, key)
      );
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    const staple = d.prepare("INSERT INTO pantry_staples (key) VALUES (?)");
    ["salt", "black pepper", "pepper", "water", "olive oil", "vegetable oil", "oil", "cooking spray", "sugar", "ice"]
      .forEach((k) => staple.run(k));
    const set = d.prepare("INSERT INTO settings (key, value) VALUES (?, ?)");
    set.run("default_headcount", "5");
  },

  // 3: Shopping list is a checklist whoever shops works through in the Walmart app.
  (d) => {
    d.exec("ALTER TABLE shop_state ADD COLUMN in_cart INTEGER NOT NULL DEFAULT 0");
  },

  // 4: Walmart picks made in the app remember a photo and package size.
  (d) => {
    d.exec(`
      ALTER TABLE products ADD COLUMN image TEXT NOT NULL DEFAULT '';
      ALTER TABLE products ADD COLUMN size TEXT NOT NULL DEFAULT '';
    `);
  },

  // 5: Claude's combo ideas ("Build a combo" batches and the "5 more like this" inbox) and its background jobs.
  (d) => {
    d.exec(`
      CREATE TABLE suggestions (
        id INTEGER PRIMARY KEY,
        batch TEXT NOT NULL,
        source TEXT NOT NULL CHECK (source IN ('build','more')),
        source_recipe_id INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        components TEXT NOT NULL DEFAULT '[]',
        how TEXT NOT NULL DEFAULT '',
        minutes INTEGER,
        protein TEXT NOT NULL DEFAULT '',
        starch TEXT NOT NULL DEFAULT '',
        veggies TEXT NOT NULL DEFAULT '[]',
        gf_note TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','added','skipped')),
        recipe_id INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
        person_id INTEGER REFERENCES people(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX suggestions_batch ON suggestions(batch);
      CREATE INDEX suggestions_status ON suggestions(source, status);
      CREATE TABLE ai_jobs (
        id INTEGER PRIMARY KEY,
        kind TEXT NOT NULL,
        ref TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','done','failed')),
        message TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        finished_at TEXT
      );
    `);
  },

  // 6: Extra things to buy that aren't for a dinner (chips, coffee beans…). They stay on the list until
  //    removed, or until 3 days after they were ticked as in the cart. key matches products.key, so a
  //    Walmart pick is remembered by name just like an ingredient's.
  (d) => {
    d.exec(`
      CREATE TABLE shop_extras (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        key TEXT NOT NULL,
        qty INTEGER NOT NULL DEFAULT 1,
        in_cart INTEGER NOT NULL DEFAULT 0,
        cart_at TEXT,
        person_id INTEGER REFERENCES people(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
  },
  // 7: What's already been bought, per dinner. A row means this ingredient for the dinner on this date
  //    went in a cart (or was ticked), so it leaves the list; another dinner that needs it still adds it.
  (d) => {
    d.exec(`
      CREATE TABLE shopped (
        date TEXT NOT NULL,
        recipe_id INTEGER NOT NULL,
        key TEXT NOT NULL,
        at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (date, recipe_id, key)
      );
    `);
  },
];

function migrate(d: DatabaseSync) {
  const { user_version } = d.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    d.exec("BEGIN");
    try {
      MIGRATIONS[v](d);
      d.exec(`PRAGMA user_version = ${v + 1}`);
      d.exec("COMMIT");
    } catch (e) {
      d.exec("ROLLBACK");
      throw e;
    }
  }
}
