// Browse chips and simple tag guessing for protein / starch / veggies.

export const PROTEINS = [
  "chicken", "beef", "pork", "sausage", "turkey", "fish", "shrimp", "eggs", "beans", "tofu", "deli", "cheese",
] as const;

export const STARCHES = [
  "rice", "pasta", "potatoes", "bread", "tortillas", "noodles", "quinoa", "breakfast",
] as const;

export const VEGGIES = [
  "broccoli", "carrots", "cucumber", "peppers", "spinach", "green beans", "corn", "zucchini", "salad",
  "tomatoes", "peas", "cabbage", "cauliflower", "asparagus", "mushrooms", "avocado", "edamame", "sweet potato",
] as const;

const PROTEIN_WORDS: [string, RegExp][] = [
  ["shrimp", /shrimp|prawn/i],
  ["fish", /salmon|tuna|cod|tilapia|fish|halibut|mahi/i],
  ["sausage", /sausage|kielbasa|brat|chorizo|hot dog/i],
  ["turkey", /turkey/i],
  ["chicken", /chicken/i],
  ["pork", /pork|bacon|ham\b|carnitas/i],
  ["beef", /beef|steak|brisket|sloppy joe|burger/i],
  ["tofu", /tofu|tempeh/i],
  ["beans", /black beans|pinto|chickpea|lentil|refried|kidney beans|white beans|cannellini/i],
  ["eggs", /\beggs?\b|frittata|omelet|shakshuka/i],
];

const STARCH_WORDS: [string, RegExp][] = [
  ["rice", /\brice\b|risotto/i],
  ["pasta", /pasta|spaghetti|penne|macaroni|ziti|linguine|fettuccine|rigatoni|lasagna|tortellini|ravioli|gnocchi|orzo/i],
  ["noodles", /noodle|ramen|udon|lo mein/i],
  ["potatoes", /potato|tots|fries|hash brown/i],
  ["tortillas", /tortilla|taco|burrito|quesadilla|enchilada|nacho/i],
  ["bread", /bread|bun|roll|sandwich|toast|pita|naan|sub\b|slider/i],
  ["quinoa", /quinoa/i],
];

export function guessTags(text: string): { protein: string; starch: string; veggies: string[] } {
  const protein = PROTEIN_WORDS.find(([, re]) => re.test(text))?.[0] ?? "";
  const starch = STARCH_WORDS.find(([, re]) => re.test(text))?.[0] ?? "";
  const lower = text.toLowerCase();
  const veggies = VEGGIES.filter((v) => {
    if (v === "salad") return /lettuce|romaine|salad|greens/.test(lower);
    if (v === "peppers") return /bell pepper|peppers\b/.test(lower);
    return lower.includes(v.replace(/s$/, ""));
  });
  return { protein, starch, veggies: [...veggies] };
}
