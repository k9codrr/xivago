"use client";

import { CARD_FILLS, CUSTOM_IMAGE, type QrTheme } from "@/components/explore/qr-theme";
import { qrScene, sceneCard, sceneHero } from "@/lib/qr-scenes";

const W = 1080;
const H = 1350;

/** A drawable URL for an image choice: a scene's SVG or the user's own photo. CSS-only images have none. */
function imageSrc(choice: string | undefined, slot: "hero" | "card", custom: string | null): string | null {
  if (choice === CUSTOM_IMAGE) return custom;
  const scene = qrScene(choice);
  if (!scene) return null;
  return slot === "hero" ? sceneHero(scene) : sceneCard(scene);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src.slice(0, 40)}`));
    img.src = src;
  });
}

/** Draws `img` to cover the box, like `object-fit: cover`. */
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function fitText(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/**
 * The profile QR as a picture to share, like a payment QR: the theme's scene
 * behind, the card image as a frame, a white plate with the code (so any
 * camera reads it) and the name underneath. Returns a PNG file.
 */
export async function renderQrShareImage({
  qrSvg,
  name,
  url,
  theme,
  customCard,
  customHero,
}: {
  qrSvg: SVGSVGElement;
  name: string;
  url: string;
  theme: QrTheme;
  customCard: string | null;
  customHero: string | null;
}): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const fill = CARD_FILLS[theme.fill];

  const heroSrc = imageSrc(theme.heroImage, "hero", customHero);
  const cardSrc = imageSrc(theme.cardImage, "card", customCard);
  const qrSrc = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(qrSvg))}`;
  const [hero, card, qr] = await Promise.all([
    heroSrc ? loadImage(heroSrc).catch(() => null) : null,
    cardSrc ? loadImage(cardSrc).catch(() => null) : null,
    loadImage(qrSrc),
  ]);

  // Backdrop
  ctx.fillStyle = "#0e0e10";
  ctx.fillRect(0, 0, W, H);
  if (hero) {
    drawCover(ctx, hero, 0, 0, W, H);
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, fill.from);
    g.addColorStop(1, fill.to);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, "rgba(0,0,0,0.35)");
  shade.addColorStop(0.45, "rgba(0,0,0,0.1)");
  shade.addColorStop(1, "rgba(0,0,0,0.7)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  // Card
  const cx = 170;
  const cy = 150;
  const cs = 740;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 24;
  roundRect(ctx, cx, cy, cs, cs, 84);
  ctx.fillStyle = fill.from;
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, cx, cy, cs, cs, 84);
  ctx.clip();
  if (card) drawCover(ctx, card, cx, cy, cs, cs);
  else {
    const g = ctx.createRadialGradient(cx + cs, cy + cs, 0, cx + cs, cy + cs, cs * 1.3);
    g.addColorStop(0, fill.to);
    g.addColorStop(1, fill.from);
    ctx.fillStyle = g;
    ctx.fillRect(cx, cy, cs, cs);
  }
  ctx.restore();

  // White plate + code
  const pad = 70;
  roundRect(ctx, cx + pad, cy + pad, cs - pad * 2, cs - pad * 2, 44);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  const qrPad = pad + 40;
  ctx.drawImage(qr, cx + qrPad, cy + qrPad, cs - qrPad * 2, cs - qrPad * 2);

  // Name + caption
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 64px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(fitText(ctx, name, W - 160), W / 2, 1010);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = "500 34px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Scan to see my profile on xivago", W / 2, 1070);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = "500 28px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(fitText(ctx, url.replace(/^https?:\/\//, ""), W - 160), W / 2, 1270);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not create the image");
  return new File([blob], "xivago-qr.png", { type: "image/png" });
}
