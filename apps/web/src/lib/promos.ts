import "server-only";
import type { Promo, PromoAudience } from "@slotbook/db";
import { prisma } from "@/lib/db";
import type { PromoDesign, PromoPlacement, PromoView } from "@/lib/promos-shared";

const NEW_ACCOUNT_DAYS = 30;

type Viewer = { isPro?: boolean; createdAt?: string | Date | null } | null;

export function toPromoView(p: Promo): PromoView {
  return {
    id: p.id,
    kind: p.kind,
    design: p.design as PromoDesign,
    badge: p.badge,
    title: p.title,
    subtitle: p.subtitle,
    highlights: p.highlights,
    icon: p.icon,
    imageUrl: p.imageUrl,
    ctaText: p.ctaText,
    ctaHref: p.ctaHref,
    newTab: p.newTab,
    bgFrom: p.bgFrom,
    bgTo: p.bgTo,
    textColor: p.textColor,
    accent: p.accent,
    dismissible: p.dismissible,
  };
}

/** Live promos for one placement that this viewer is in the audience for, best first. */
export async function getActivePromos(placement: PromoPlacement, viewer: Viewer): Promise<PromoView[]> {
  const now = new Date();
  const audiences: PromoAudience[] = ["ALL"];
  if (viewer) {
    audiences.push(viewer.isPro ? "PRO" : "FREE");
    const created = viewer.createdAt ? new Date(viewer.createdAt) : null;
    if (created && now.getTime() - created.getTime() < NEW_ACCOUNT_DAYS * 86_400_000) audiences.push("NEW_USERS");
  }
  const rows = await prisma.promo.findMany({
    where: {
      isActive: true,
      placements: { has: placement },
      audience: { in: audiences },
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      ],
    },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    take: 12,
  });
  return rows.map(toPromoView);
}
