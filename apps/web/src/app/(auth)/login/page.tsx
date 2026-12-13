import type { Metadata } from "next";
import LoginScreen from "./login-screen";
import { getPublicProfileWithSocial } from "@/lib/profile";
import { publicEnv } from "@/lib/env";
import { SCENE_PARAM, qrScene } from "@/lib/qr-scenes";

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Profiles need a sign-in, so a shared profile link (WhatsApp, iMessage, ...)
 * lands here as /login?callbackUrl=/u/<id>?qr=<scene>. Link-preview crawlers
 * read this page, so for that case it describes the profile with its themed
 * preview image (only the name, photo and role line any visitor may see).
 */
export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const callback = (await searchParams).callbackUrl;
  if (typeof callback !== "string") return {};
  let target: URL;
  try {
    target = new URL(callback, "http://local");
  } catch {
    return {};
  }
  const id = /^\/u\/([^/]+)$/.exec(target.pathname)?.[1];
  if (!id) return {};
  const profile = await getPublicProfileWithSocial(id, null);
  if (!profile) return {};
  const scene = qrScene(target.searchParams.get(SCENE_PARAM));
  const base = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const image = `${base}/u/${profile.id}/preview${scene ? `?${SCENE_PARAM}=${scene.id}` : ""}`;
  const title = `${profile.name} on xivago`;
  const description = "Scan & find the right person on xivago.";
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default LoginScreen;
