/**
 * Picture themes for the profile QR ("scenes"). Each has a tall hero image, a
 * square card image and pre-rendered copies for link previews, all under
 * /public/qr-themes. Shared by the Explore QR hero (client) and the profile
 * page / link-preview image (server), so it must stay free of client-only code.
 */
export const QR_SCENES = [
  { id: "skyline", file: "city", label: "City nights" },
  { id: "hills", file: "dawn", label: "Dawn" },
  { id: "shore", file: "beach", label: "Beach" },
  { id: "diwali", file: "diwali", label: "Diwali" },
  { id: "northern", file: "aurora", label: "Northern lights" },
] as const;

export type QrScene = (typeof QR_SCENES)[number];
export type QrSceneId = QrScene["id"];

/** The scene for a URL param / stored value, or null if it isn't one. */
export function qrScene(id: unknown): QrScene | null {
  return QR_SCENES.find((s) => s.id === id) ?? null;
}

export const sceneHero = (s: QrScene) => `/qr-themes/${s.file}-hero.svg`;
export const sceneCard = (s: QrScene) => `/qr-themes/${s.file}-card.svg`;
/** 1200x630 JPEG and 360px PNG, for the server-rendered link preview. */
export const sceneOg = (s: QrScene) => `/qr-themes/${s.file}-og.jpg`;
export const sceneCardPng = (s: QrScene) => `/qr-themes/${s.file}-card.png`;

/** Query param that carries the sharer's scene on a profile link. */
export const SCENE_PARAM = "qr";

/** Canonical profile link, with the scene when one is chosen. */
export function profileLink(origin: string, userId: string, scene: QrSceneId | null) {
  const base = `${origin}/u/${userId}`;
  return scene ? `${base}?${SCENE_PARAM}=${scene}` : base;
}
