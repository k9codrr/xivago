import "server-only";
import { prisma } from "@/lib/db";
import { qrScene, type QrScene } from "@/lib/qr-scenes";

/**
 * The scene a shared profile link wears: the one in the link (`?qr=`) if it
 * has one, otherwise the profile owner's own QR theme. So anyone sharing
 * anyone's profile gets the owner's themed card in the preview.
 */
export async function profileScene(userId: string, fromLink: unknown): Promise<QrScene | null> {
  const linked = qrScene(fromLink);
  if (linked) return linked;
  const owner = await prisma.user.findUnique({ where: { id: userId }, select: { qrScene: true } }).catch(() => null);
  return qrScene(owner?.qrScene);
}
