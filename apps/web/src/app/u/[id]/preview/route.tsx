import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getPublicProfileWithSocial } from "@/lib/profile";
import { SCENE_PARAM, sceneCardPng, sceneOg } from "@/lib/qr-scenes";
import { profileScene } from "@/lib/qr-scene-owner";
import { PreviewCard } from "./preview-card";

export const runtime = "nodejs";

const SIZE = { width: 1200, height: 630 };

/** A file under /public as a data URL (the scene images are pre-rendered PNG/JPEG for this). */
async function publicDataUrl(file: string, type: string) {
  const buf = await readFile(path.join(process.cwd(), "public", file));
  return `data:${type};base64,${buf.toString("base64")}`;
}

/** The avatar as a data URL, or null if it can't be fetched quickly or isn't PNG/JPEG (all the renderer reads). */
async function avatarDataUrl(src: string | null, origin: string) {
  if (!src) return null;
  try {
    const res = await fetch(new URL(src, origin), { signal: AbortSignal.timeout(3000) });
    const type = res.headers.get("content-type")?.split(";")[0] ?? "";
    if (!res.ok || !["image/png", "image/jpeg"].includes(type)) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * Link-preview image for a profile (see generateMetadata in ../page.tsx). With
 * `?qr=<scene>` it wears the sharer's QR theme -- scene behind, card in front --
 * the way payment apps dress a shared QR. Shows only the name, photo and the
 * public role/company line, which even a private profile shows to everyone.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const profile = await getPublicProfileWithSocial(id, null);
  if (!profile) return new Response("Not found", { status: 404 });

  const scene = await profileScene(profile.id, url.searchParams.get(SCENE_PARAM));
  const [bg, card, avatar] = await Promise.all([
    scene ? publicDataUrl(sceneOg(scene), "image/jpeg").catch(() => null) : null,
    scene ? publicDataUrl(sceneCardPng(scene), "image/png").catch(() => null) : null,
    avatarDataUrl(profile.avatarUrl, url.origin),
  ]);
  const subtitle = profile.companyName ?? (profile.username ? `@${profile.username}` : "On xivago");
  const initial = profile.name.trim().charAt(0).toUpperCase() || "?";

  return new ImageResponse(
    (
      <PreviewCard bg={bg} card={card} avatar={avatar} name={profile.name} subtitle={subtitle} initial={initial} />
    ),
    {
      ...SIZE,
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    },
  );
}
