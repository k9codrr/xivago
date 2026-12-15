import { z } from "zod";
import { FEATURE_ICON, type FeatureIconName } from "@/components/home/home-theme";

/*
 * Admin banners and ads (Promo rows, /admin/promos). Shared by the admin editor,
 * the API and the <PromoSlot> that draws them in the app.
 */

/** Where a promo can show. Each id is one <PromoSlot placement=…> in the app. */
export const PROMO_PLACEMENTS = [
  { id: "home_top", label: "Home: top", where: "Under the greeting on every home design" },
  { id: "dusk_marquee", label: "Dusk home: marquee slides", where: "Replaces the big poster slides (POST ONCE, SPIN DAILY…)" },
  { id: "dusk_offers", label: "Dusk home: welcome offers", where: "Replaces the cards in the “Welcome offers” row" },
  { id: "dusk_ads", label: "Dusk home: ad slides", where: "A swipeable row of ads below “In the spotlight”" },
  { id: "home_bottom", label: "Home: above the posts", where: "Above the post list (classic home: above the categories)" },
  { id: "feed_top", label: "Feed tab: top", where: "Under the Feed header, above its tabs" },
  { id: "explore_top", label: "Explore tab: top", where: "Top of the Explore tab" },
  { id: "chats_top", label: "Chats tab: top", where: "Top of the chat list" },
  { id: "profile_top", label: "Profile tab", where: "On your own profile, under the buttons" },
] as const;
export type PromoPlacement = (typeof PROMO_PLACEMENTS)[number]["id"];
export const PLACEMENT_IDS = PROMO_PLACEMENTS.map((p) => p.id) as [PromoPlacement, ...PromoPlacement[]];

/** Looks. The renderer for each is in components/promos/promo-card.tsx. */
export const PROMO_DESIGNS = [
  { id: "gradient", label: "Offer card", hint: "Gradient card with a 3D icon, title, line and button" },
  { id: "poster", label: "Poster", hint: "Huge title, boxed highlight words, line and button (Dusk marquee look)" },
  { id: "image", label: "Image ad", hint: "Full image, text over a dark fade, button" },
  { id: "split", label: "Split", hint: "Text and button on the left, image or icon on the right" },
  { id: "spotlight", label: "Tall slide", hint: "Portrait image card for slide rows, button under it" },
  { id: "strip", label: "Slim strip", hint: "One line: icon, text and an arrow. Quiet announcements" },
  { id: "glass", label: "Glass", hint: "Frosted card over the page, icon, title and button" },
] as const;
export type PromoDesign = (typeof PROMO_DESIGNS)[number]["id"];
export const DESIGN_IDS = PROMO_DESIGNS.map((d) => d.id) as [PromoDesign, ...PromoDesign[]];

export const PROMO_ICONS = Object.values(FEATURE_ICON) as FeatureIconName[];

/** Colour presets offered in the editor (from, to, text, button). */
export const PROMO_PALETTES: { name: string; bgFrom: string; bgTo: string; textColor: string; accent: string }[] = [
  { name: "Violet", bgFrom: "#5B45E8", bgTo: "#3B1D96", textColor: "#FFFFFF", accent: "#FFFFFF" },
  { name: "Wine", bgFrom: "#7A2E36", bgTo: "#4E1D24", textColor: "#FFFFFF", accent: "#FFFFFF" },
  { name: "Forest", bgFrom: "#22663F", bgTo: "#173F29", textColor: "#FFFFFF", accent: "#7CF29A" },
  { name: "Ocean", bgFrom: "#2C4C8F", bgTo: "#1B2F5C", textColor: "#FFFFFF", accent: "#FFFFFF" },
  { name: "Sunset", bgFrom: "#F97316", bgTo: "#BE185D", textColor: "#FFFFFF", accent: "#FFFFFF" },
  { name: "Gold", bgFrom: "#F5C04A", bgTo: "#C98A12", textColor: "#1A1200", accent: "#1A1200" },
  { name: "Charcoal", bgFrom: "#2A2833", bgTo: "#17161B", textColor: "#FFFFFF", accent: "#5B45E8" },
  { name: "Paper", bgFrom: "#FFFFFF", bgTo: "#ECEAF4", textColor: "#17161B", accent: "#5B45E8" },
];

export const PROMO_AUDIENCES = [
  { id: "ALL", label: "Everyone" },
  { id: "NEW_USERS", label: "New accounts (last 30 days)" },
  { id: "PRO", label: "Pro members" },
  { id: "FREE", label: "Non-Pro members" },
] as const;

/** What the app needs to draw one promo. */
export interface PromoView {
  id: string;
  kind: "BANNER" | "AD";
  design: PromoDesign;
  badge: string | null;
  title: string;
  subtitle: string | null;
  highlights: string[];
  icon: string | null;
  imageUrl: string | null;
  ctaText: string | null;
  ctaHref: string | null;
  newTab: boolean;
  bgFrom: string;
  bgTo: string;
  textColor: string;
  accent: string;
  dismissible: boolean;
}

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #5B45E8");
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));
/** In-app paths ("/spin") or full https links. */
const href = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//.test(v), "Start with / for an app page, or https://")
  .nullish()
  .transform((v) => (v ? v : null));
const optDate = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Not a valid date" });
      return z.NEVER;
    }
    return d;
  });

export const promoInputSchema = z
  .object({
    kind: z.enum(["BANNER", "AD"]),
    name: z.string().trim().min(1, "Give it a name").max(80),
    design: z.enum(DESIGN_IDS),
    placements: z.array(z.enum(PLACEMENT_IDS)).min(1, "Pick at least one place to show it"),
    badge: optText(40),
    title: z.string().trim().min(1, "Add a title").max(80),
    subtitle: optText(160),
    highlights: z.array(z.string().trim().min(1).max(16)).max(4).default([]),
    icon: z
      .string()
      .nullish()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || (PROMO_ICONS as string[]).includes(v), "Unknown icon"),
    imageUrl: z
      .string()
      .trim()
      .url()
      .max(1000)
      .nullish()
      .or(z.literal(""))
      .transform((v) => (v ? v : null)),
    ctaText: optText(24),
    ctaHref: href,
    newTab: z.boolean().default(false),
    bgFrom: hex,
    bgTo: hex,
    textColor: hex,
    accent: hex,
    audience: z.enum(["ALL", "NEW_USERS", "PRO", "FREE"]),
    dismissible: z.boolean().default(false),
    priority: z.coerce.number().int().min(-100).max(100).default(0),
    isActive: z.boolean().default(true),
    startsAt: optDate,
    endsAt: optDate,
  })
  .superRefine((v, ctx) => {
    if ((v.design === "image" || v.design === "spotlight") && !v.imageUrl) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["imageUrl"], message: "This design needs an image" });
    }
    if (v.ctaText && !v.ctaHref) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["ctaHref"], message: "Where should the button go?" });
    }
    if (v.startsAt && v.endsAt && v.endsAt <= v.startsAt) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endsAt"], message: "End must be after the start" });
    }
  });
export type PromoInput = z.input<typeof promoInputSchema>;
