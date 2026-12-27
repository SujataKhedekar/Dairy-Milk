import type { IngredientName } from "@/lib/atlas";
import { WRAPPER_BOX } from "@/lib/atlas";

export type FlavourId = keyof typeof WRAPPER_BOX;

export type Product = {
  id: FlavourId;
  /** Product name exactly as Cadbury UK lists it. */
  name: string;
  /** Short name for the carousel headline, split per line. */
  display: string[];
  /** Pack size of the product the official link points at. */
  size: string;
  /** Original campaign line written for this concept — not a Cadbury slogan. */
  line: string;
  /** Original sensory copy written for this concept. */
  sensory: string;
  /** Short, factual description of what is in the bar. */
  makeup: string;
  /** Three plainly-true facts shown on the "turn it around" panel. */
  facts: string[];
  /** Official Cadbury UK product page. */
  url: string;
  /** Accent colour sampled from the supplied wrapper artwork. */
  accent: string;
  /** Hero / section background for this flavour. */
  bg: string;
  /** Deeper shade used for vignettes and the card gradient. */
  deep: string;
  /** Colour of the rim light while this flavour is on screen. */
  rim: string;
  /** Ingredient sprites that belong to this flavour, strongest first. */
  bits: IngredientName[];
  /** What the chocolate hides inside, revealed when a chunk is broken. */
  inside: "plain" | "caramel" | "hazelnut" | "fruitnut" | "oreo";
};

export const PRODUCTS: Product[] = [
  {
    id: "original",
    name: "Cadbury Dairy Milk",
    display: ["Dairy Milk"],
    size: "180g bar",
    line: "The one that started it all.",
    sensory: "Slow, round and milky. It softens before you've finished the first chunk.",
    makeup: "Classic Cadbury milk chocolate — nothing else in the way.",
    facts: ["Milk chocolate bar", "Vegetarian friendly", "Also sold as a 110g and 360g bar"],
    url: "https://www.cadbury.co.uk/products/cadbury-dairy-milk-chocolate-bar-180g/",
    accent: "#8B45C0",
    bg: "#4B0983",
    deep: "#260044",
    rim: "#C79BFF",
    bits: ["chocolate", "broken", "shavings"],
    inside: "plain",
  },
  {
    id: "caramel",
    name: "Cadbury Dairy Milk Caramel",
    display: ["Caramel"],
    size: "180g bar",
    line: "Take it slow.",
    sensory: "Press a chunk and it gives. Golden caramel takes its time getting anywhere.",
    makeup: "Cadbury milk chocolate chunks filled with soft caramel.",
    facts: ["Milk chocolate with a caramel filling", "Vegetarian friendly", "Also sold as a 120g and 360g bar"],
    url: "https://www.cadbury.co.uk/products/cadbury-dairy-milk-caramel-chocolate-bar-180g/",
    accent: "#E6A52E",
    bg: "#56199A",
    deep: "#2B0658",
    rim: "#FFD482",
    bits: ["caramel", "chocolate", "shavings"],
    inside: "caramel",
  },
  {
    id: "fruit-nut",
    name: "Cadbury Dairy Milk Fruit & Nut",
    display: ["Fruit & Nut"],
    size: "180g bar",
    line: "A little more in every bite.",
    sensory: "Sweet raisins, a clean snap of almond, and the milk chocolate holding it together.",
    makeup: "Cadbury milk chocolate with raisins and almonds.",
    facts: ["Milk chocolate with raisins and almonds", "Vegetarian friendly", "Also sold as a 110g and 280g bar"],
    url: "https://www.cadbury.co.uk/products/cadbury-dairy-milk-fruit-and-nut-chocolate-bar-180g/",
    accent: "#A32A4E",
    bg: "#52157F",
    deep: "#29063F",
    rim: "#FF9BB8",
    bits: ["raisin", "almond", "broken", "shavings"],
    inside: "fruitnut",
  },
  {
    id: "whole-nut",
    name: "Cadbury Dairy Milk Wholenut",
    display: ["Whole Nut"],
    size: "180g bar",
    line: "Bring on the crunch.",
    sensory: "Whole roasted hazelnuts, still warm-tasting, set right through the bar.",
    makeup: "Cadbury milk chocolate with whole roasted hazelnuts.",
    facts: ["Milk chocolate with whole hazelnuts", "Vegetarian friendly", "Also sold as a 120g and 280g bar"],
    url: "https://www.cadbury.co.uk/products/cadbury-dairy-milk-wholenut-chocolate-bar-180g/",
    accent: "#B9703C",
    bg: "#4E1288",
    deep: "#25053F",
    rim: "#FFC18A",
    bits: ["hazelnut", "chocolate", "shavings"],
    inside: "hazelnut",
  },
  {
    id: "oreo",
    name: "Cadbury Dairy Milk Oreo",
    display: ["Oreo"],
    size: "300g bar",
    line: "Twist up your chocolate moment.",
    sensory: "Cool vanilla cream, dark cookie rubble, and that familiar purple around it all.",
    makeup: "Cadbury milk chocolate with a vanilla-flavour filling and Oreo biscuit pieces.",
    facts: ["Milk chocolate with Oreo biscuit pieces", "Vegetarian friendly", "Also sold as a 120g bar"],
    url: "https://www.cadbury.co.uk/products/cadbury-dairy-milk-oreo-chocolate-bar-300g/",
    accent: "#0E7CD4",
    bg: "#4A1F96",
    deep: "#200847",
    rim: "#93D0FF",
    bits: ["cookie", "cookie-piece", "shavings", "broken"],
    inside: "oreo",
  },
];

export const BRAND_URL = "https://www.cadbury.co.uk/products/brands/cadbury-dairy-milk/";
export const SITE_URL = "https://www.cadbury.co.uk/";

export const byId = (id: FlavourId) => PRODUCTS.find((p) => p.id === id)!;
export const indexOf = (id: FlavourId) => PRODUCTS.findIndex((p) => p.id === id);
