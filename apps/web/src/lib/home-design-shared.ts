/** Home page designs. Shared by the server (cookie read) and the client store. */
export type HomeDesign = "dusk" | "bazaar" | "aisle";

export const HOME_DESIGNS: HomeDesign[] = ["dusk", "bazaar", "aisle"];

/** Used when nothing is saved, and for the retired "classic" design. */
export const DEFAULT_HOME_DESIGN: HomeDesign = "dusk";

export const HOME_DESIGN_COOKIE = "xivago-home-design";

export function isHomeDesign(value: unknown): value is HomeDesign {
  return value === "dusk" || value === "bazaar" || value === "aisle";
}
