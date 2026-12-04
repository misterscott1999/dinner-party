import type { IconName } from "./icons";

// Gluten flags for whoever in the family has celiac (GLUTEN_FREE_FOR in .env.local names them). We never filter recipes out; we flag what needs a swap.
// Levels: "hard" = no easy GF swap, "swap" = easy GF swap, "check" = usually GF but read the label.

/** "Gluten-free for <name>" heading, or plain "Gluten-free" when no name is set. */
export function gfHeading(): string {
  const name = (process.env.GLUTEN_FREE_FOR ?? "").trim();
  return name ? `Gluten-free for ${name}` : "Gluten-free";
}

export type GfLevel = "hard" | "swap" | "check";
export type GfFlag = { term: string; level: GfLevel; tip: string };
export type GfStatus = "ok" | "check" | "swap" | "hard";

type Rule = [RegExp, GfLevel, string, string];

const RULES: Rule[] = [
  // Hard to swap
  [/\bseitan\b|vital wheat gluten/i, "hard", "seitan", "Seitan is pure gluten. Use tofu, chicken or tempeh instead."],
  [/malt vinegar/i, "hard", "malt vinegar", "Use cider or white vinegar instead."],
  [/\bmalt(ed)?\b(?! vinegar)/i, "hard", "malt", "Malt is barley. Leave it out or find a GF substitute."],
  [/beer[- ]batter|\bbeer\b|\bale\b|\blager\b|\bstout\b/i, "hard", "beer", "Use GF beer, or sparkling water in batters."],
  [/phyllo|\bfilo\b|puff pastry/i, "hard", "pastry dough", "GF puff pastry/phyllo is hard to find. Consider a different crust."],
  [/\bbarley\b/i, "hard", "barley", "Swap for rice, sorghum or certified-GF oats."],
  [/\bfarro\b|\bspelt\b|wheat berr|\bfreekeh\b/i, "hard", "farro / spelt", "Swap for brown rice, sorghum or quinoa."],
  [/\bcouscous\b/i, "hard", "couscous", "Swap for quinoa or rice. GF couscous is rare."],
  [/\bbulgur\b/i, "hard", "bulgur", "Swap for quinoa."],
  [/\brye\b/i, "hard", "rye", "No good GF rye. Use a GF bread."],
  [/\bpierog(i|ies)\b/i, "hard", "pierogies", "GF pierogies are hard to find. Roasted potatoes work instead."],

  // Easy swaps
  [/(?<!(almond|rice|coconut|tapioca|corn|chickpea|oat|cassava|potato|sorghum|gf|gluten[- ]free) )flour\b(?! tortilla)/i, "swap", "flour", "Use your GF flour blend."],
  [/soy sauce|\bshoyu\b/i, "swap", "soy sauce", "Use tamari or GF soy sauce."],
  [/teriyaki|hoisin|oyster sauce|stir[- ]fry sauce/i, "swap", "bottled sauce", "Buy a GF-labeled version (or make it with tamari)."],
  [/\b(spaghetti|penne|pasta|macaroni|mac (&|and) cheese|linguine|fettuccine|rigatoni|lasagna|orzo|ziti|rotini|tortellini|ravioli|gnocchi)\b/i, "swap", "pasta", "Use GF pasta."],
  [/(?<!rice )\b(egg noodles|noodles|ramen|udon|lo mein)\b/i, "swap", "noodles", "Use rice noodles or GF noodles."],
  [/bread ?crumbs|\bpanko\b|croutons|\bstuffing\b/i, "swap", "breadcrumbs", "Use GF breadcrumbs or crushed GF crackers."],
  [/\b(bread|buns?|dinner rolls?|sub rolls?|hoagie|hawaiian rolls?|slider buns?|baguette|brioche|bagels?|english muffins?|pita|naan|croissants?|sourdough|toast|texas toast|garlic bread)\b/i, "swap", "bread", "Use GF bread or buns."],
  [/(?<!corn )\btortillas?\b|\bwraps?\b/i, "swap", "tortillas", "Use corn tortillas or GF wraps."],
  [/pizza dough|pizza crust|frozen pizza|pie crust|\bbiscuits?\b|crescent|pancake mix|\bwaffles?\b|\bpancakes?\b|bisquick|cake mix|brownie mix|graham|\bcrackers?\b|\bpretzels?\b|\bcookies?\b/i, "swap", "baked goods", "Use a GF mix or GF version."],
  [/cream of (mushroom|chicken|celery)|condensed .*soup|\bgravy\b|\broux\b/i, "swap", "soup / gravy", "Use a GF version, or thicken with cornstarch."],
  [/\b(potstickers?|dumplings?|gyoza|wontons?|egg rolls?)\b/i, "swap", "dumplings", "Buy GF potstickers/dumplings (check the label)."],
  [/fish sticks|chicken nuggets|chicken tenders|\bbreaded\b|\bbattered\b|orange chicken|meatballs|falafel/i, "swap", "breaded / frozen", "Buy a GF version (check the label), or make your own with GF crumbs."],
  [/canned .*soup|tomato soup|chicken noodle soup|boxed soup/i, "swap", "canned soup", "Many canned soups use wheat flour. Buy one labeled GF."],
  [/\boats?\b|oatmeal/i, "swap", "oats", "Use certified-GF oats."],

  // Usually fine, check the label
  [/worcestershire/i, "check", "worcestershire", "Most US Worcestershire is GF, but check the label."],
  [/sausage|bratwurst|\bbrats\b|kielbasa|hot dogs?|deli (meat|turkey|ham)|lunch ?meat|pepperoni/i, "check", "processed meat", "Usually GF, but check the label."],
  [/taco seasoning|seasoning (packet|mix)|taco kit|bbq sauce|barbecue sauce|enchilada sauce|sloppy joe|\bchili\b|baked beans|salad dressing|caesar dressing|ranch/i, "check", "sauces & mixes", "Some contain wheat. Check the label."],
  [/tater tots|frozen fries|french fries|hash browns/i, "check", "frozen potatoes", "Most are GF, but some coatings use wheat. Check the label."],
  [/tortilla chips|corn chips/i, "check", "chips", "Usually GF. Check for a GF label."],
];

const SAFE_LINE = /gluten[- ]free|\bgf\b|tamari|certified/i;
const ORDER: GfStatus[] = ["ok", "check", "swap", "hard"];

export function analyzeGluten(lines: string[]): { status: GfStatus; flags: GfFlag[] } {
  const flags: GfFlag[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    if (!line || SAFE_LINE.test(line)) continue;
    for (const [re, level, term, tip] of RULES) {
      if (re.test(line) && !seen.has(term)) {
        seen.add(term);
        flags.push({ term, level, tip });
      }
    }
  }
  let status: GfStatus = "ok";
  for (const f of flags) {
    if (ORDER.indexOf(f.level) > ORDER.indexOf(status)) status = f.level;
  }
  flags.sort((a, b) => ORDER.indexOf(b.level) - ORDER.indexOf(a.level));
  return { status, flags };
}

// Colours are the gf-* custom colour roles from the design system (app/globals.css); icons are Material Symbols.
export const GF_LABEL: Record<GfStatus, { icon: IconName; label: string; cls: string }> = {
  ok: { icon: "check_circle", label: "GF as written", cls: "bg-gf-ok-container text-on-gf-ok-container" },
  check: { icon: "search", label: "GF – check labels", cls: "bg-gf-check-container text-on-gf-check-container" },
  swap: { icon: "swap_horiz", label: "Easy GF swap", cls: "bg-gf-swap-container text-on-gf-swap-container" },
  hard: { icon: "warning", label: "Hard to make GF", cls: "bg-error-container text-on-error-container" },
};
