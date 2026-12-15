import { cookies } from "next/headers";
import { getOptionalUser } from "@/lib/guards";
import { AppHeader } from "@/components/app-header";
import type { HeroSlideData } from "@/components/featured/hero-slider";
import { getHeroSlides } from "@/lib/featured";
import { maskDemandAuthor } from "@/lib/demand-privacy";
import { SideMenu } from "@/components/side-menu";
import { HomeDesignSwitch } from "@/components/home/home-design-switch";
import {
  DEFAULT_HOME_DESIGN,
  HOME_DESIGN_COOKIE,
  isHomeDesign,
  type HomeDesign,
} from "@/lib/home-design-shared";
import { getStorefront } from "@/lib/home-storefront";
import { getHomePersonal } from "@/lib/home-personal";
import { prisma } from "@/lib/db";
import { GuideHost } from "@/components/guide/guide-host";

import { HOME_CATEGORIES } from "@/lib/home-categories";
import { AskXivagoEntry } from "@/components/concierge/ask-xivago-entry";
import { isConciergeEnabledFor } from "@/lib/concierge/server";

export default async function FeedTabs() {
  const user = await getOptionalUser();
  if (!user) return null;

  const cookieValue = (await cookies()).get(HOME_DESIGN_COOKIE)?.value;
  const design: HomeDesign = isHomeDesign(cookieValue)
    ? cookieValue
    : DEFAULT_HOME_DESIGN;

  // Dates → strings for the client component.
  const [heroData, storefront, account] = await Promise.all([
    getHeroSlides(),
    getStorefront(),
    prisma.user
      .findUnique({
        where: { id: user.id },
        select: { creditBalance: true, createdAt: true },
      })
      .catch(() => null),
  ]);
  // Dusk also shows the user's own saves, spots, interests and who engaged with their posts.
  const personal =
    design === "dusk"
      ? await getHomePersonal(user.id, [
          ...storefront.fresh.map((p) => p.id),
          ...heroData.slides.flatMap((s) => (s.demand ? [s.demand.id] : [])),
        ])
      : null;
  const slides = heroData.slides.map((s) =>
    s.demand ? { ...s, demand: maskDemandAuthor(s.demand, user) } : s,
  );
  const heroSlides: HeroSlideData[] = JSON.parse(JSON.stringify(slides));

  const hourIST = Number(
    new Date().toLocaleString("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }),
  );
  const firstName = (user.name ?? "").trim().split(/\s+/)[0] ?? "";
  const greeting =
    hourIST < 12
      ? "Good morning"
      : hourIST < 17
        ? "Good afternoon"
        : "Good evening";
  const today = firstName ? `${greeting}, ${firstName}` : greeting;

  const menuUser = {
    name: user.name ?? "",
    handle:
      (user as { handle?: string }).handle ??
      (user.name ? user.name.toLowerCase().replace(/\s+/g, "") : "user"),
    avatarUrl: user.image ?? "/icons/avatar-placeholder.svg",
    followingCount: (user as { followingCount?: number }).followingCount ?? 0,
    followerCount: (user as { followerCount?: number }).followerCount ?? 0,
    isPro: user.isPro ?? false,
  };
  const conciergeEnabled = isConciergeEnabledFor(user.id);
  // First-run intro + tour: accounts from the last 30 days (older ones open it from /guide).
  const NEW_ACCOUNT_DAYS = 30;
  const isNewAccount =
    !!account?.createdAt &&
    Date.now() - account.createdAt.getTime() <
      NEW_ACCOUNT_DAYS * 24 * 60 * 60 * 1000;
  const guide = (
    <GuideHost isNew={isNewAccount} firstName={firstName || undefined} />
  );

  return (
    <>
      {guide}
      <HomeDesignSwitch
        initial={design}
        header={
          <AppHeader user={menuUser} credits={account?.creditBalance ?? 0} />
        }
        sideMenu={<SideMenu user={menuUser} />}
        greeting={today}
        credits={account?.creditBalance ?? 0}
        slides={heroSlides}
        storefront={storefront}
        personal={personal}
        categories={HOME_CATEGORIES}
        conciergeEnabled={conciergeEnabled}
        concierge={conciergeEnabled ? <AskXivagoEntry /> : null}
      />
    </>
  );
}
