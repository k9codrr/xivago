/**
 * Shared look-up data for the Bazaar and Aisle home designs. Icons come from the
 * app's own icon systems (see FeatureIcon and CatIcon in ./shared), never loose files.
 */

/**
 * One hue per category, picked to sit well behind its image. Used for the page
 * wash that follows the active hero slide / tab and for tile backgrounds.
 */
export const CATEGORY_TINT: Record<string, string> = {
  "13": "#2EC4A6", // Health: clinical teal
  "14": "#C9913F", // Legal: walnut & brass
  "15": "#E3B23C", // Finance: gold
  "16": "#4F8EF7", // Real estate: sky blue
  "17": "#3FA7E8", // Immigration: passport blue
  "18": "#8E7CF0", // IP & patents: violet
  "19": "#3D7BE0", // Business: corporate blue
  "20": "#F08A3C", // Career: orange
  "21": "#E9A23B", // Spiritual: saffron
  "22": "#6E8FB8", // B2B: steel
  "23": "#F2558A", // Events: pink
  "24": "#2DB4E3", // Travel: cyan
  "25": "#7B8BFF", // Tech: periwinkle
  "26": "#F2994A", // Education: amber
  "27": "#F2786B", // Family: coral
  "28": "#E6A15A", // Pets: honey
  "29": "#E77FB3", // Beauty: rose
  "30": "#B07CF0", // Creative: lilac
  "8": "#43C08A", // Customers: green
  "10": "#4DB6E8", // Data: blue
};

export const BRAND_TINT = "#6366F1";

export function tintFor(categoryId: string | null | undefined): string {
  return (categoryId && CATEGORY_TINT[categoryId]) || BRAND_TINT;
}

/** `#rrggbb` + alpha (0–1) → `rgb(r g b / a)`. */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${a})`;
}

/** Category sections for the big tile grids, in display order. */
export const CATEGORY_SECTIONS: { title: string; ids: string[] }[] = [
  { title: "Expert help", ids: ["14", "15", "18", "17", "19", "22", "16", "10"] },
  { title: "Life & home", ids: ["13", "27", "28", "29", "21", "30", "23", "24"] },
  { title: "Work & growth", ids: ["20", "26", "25", "8"] },
];

/**
 * Feature icons by name. Drawn by <FeatureIcon>, which follows the set picked in
 * Settings → Explore icons (drawn metal finishes, colour 3D or Pinterest), so the
 * home page and Explore always share one icon language.
 */
export const FEATURE_ICON = {
  post: "megaphone",
  featured: "rocket",
  spin: "gift",
  groups: "groups",
  reels: "reels",
  near: "pin",
  invite: "star",
  credits: "coin",
  slots: "slots",
  chats: "chat",
  saved: "bookmark",
  trending: "fire",
  ideas: "bulb",
  history: "receipt",
  money: "money",
  globe: "globe",
  bell: "bell",
  pkg: "package",
  spends: "spends",
  all: "categories",
} as const;

export type FeatureIconName = (typeof FEATURE_ICON)[keyof typeof FEATURE_ICON];

/** Real city photos in /public/cities, with coordinates for "set my location". */
export const CITY_SPOTLIGHT: { name: string; slug: string; secondary: string; lat: number; lng: number }[] = [
  { name: "Delhi NCR", slug: "delhi-ncr", secondary: "National Capital Region", lat: 28.6139, lng: 77.209 },
  { name: "Mumbai", slug: "mumbai", secondary: "Maharashtra", lat: 19.076, lng: 72.8777 },
  { name: "Bangalore", slug: "bangalore", secondary: "Karnataka", lat: 12.9716, lng: 77.5946 },
  { name: "Hyderabad", slug: "hyderabad", secondary: "Telangana", lat: 17.385, lng: 78.4867 },
  { name: "Pune", slug: "pune", secondary: "Maharashtra", lat: 18.5204, lng: 73.8567 },
  { name: "Chennai", slug: "chennai", secondary: "Tamil Nadu", lat: 13.0827, lng: 80.2707 },
  { name: "Kolkata", slug: "kolkata", secondary: "West Bengal", lat: 22.5726, lng: 88.3639 },
  { name: "Jaipur", slug: "jaipur", secondary: "Rajasthan", lat: 26.9124, lng: 75.7873 },
  { name: "Noida", slug: "noida", secondary: "Uttar Pradesh", lat: 28.5355, lng: 77.391 },
  { name: "Gurgaon", slug: "gurgaon", secondary: "Haryana", lat: 28.4595, lng: 77.0266 },
];

/** What people search for, cycled through the search bar placeholder. */
export const SEARCH_HINTS = [
  "a divorce lawyer",
  "CA for GST filing",
  "home loan advice",
  "a dog trainer",
  "wedding photographer",
  "visa consultant",
  "React developer",
  "trademark filing",
  "career coach",
  "flat on rent",
];
