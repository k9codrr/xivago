/** Home page designs. Shared by the server (cookie read) and the client store. */
export type HomeDesign = "classic" | "bazaar" | "aisle" | "dusk";

export const HOME_DESIGNS: HomeDesign[] = ["classic", "bazaar", "aisle", "dusk"];

export const HOME_DESIGN_COOKIE = "xivago-home-design";

export function isHomeDesign(value: unknown): value is HomeDesign {
  return value === "classic" || value === "bazaar" || value === "aisle" || value === "dusk";
}
