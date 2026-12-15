import { cookies } from "next/headers";
import { getOptionalUser } from "@/lib/guards";
import { AppHeader } from "@/components/app-header";
import { FeedInteractiveSection } from "@/components/feed-interactive-section";
import { PromoSlot } from "@/components/promos/promo-slot";
import {
  HeroSlider,
  type HeroSlideData,
} from "@/components/featured/hero-slider";
import { getHeroSlides } from "@/lib/featured";
import { maskDemandAuthor } from "@/lib/demand-privacy";
import { LocationHeader } from "@/components/location-header";
import { SideMenu } from "@/components/side-menu";
import { HomeDesignSwitch } from "@/components/home/home-design-switch";
import {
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
    : "classic";
  const needsStorefront = design !== "classic";

  // Dates → strings for the client component.
  const [heroData, storefront, account] = await Promise.all([
    getHeroSlides(),
    needsStorefront ? getStorefront() : Promise.resolve(null),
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
          ...(storefront?.fresh.map((p) => p.id) ?? []),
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

  const classic = (
    <main className="relative flex h-full min-h-dvh max-h-full flex-col bg-black pt-0 text-white antialiased selection:bg-brand-600/40 light:bg-neutral-50">
      {/* One quiet key light from above instead of coloured blur blobs */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgb(99_102_241/0.14),transparent_70%)]"
      />

      {/* ── Navigation bar ── */}
      <header className="relative z-50 w-full px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <AppHeader user={menuUser} credits={account?.creditBalance ?? 0} />

        {/* Large title with user location */}
        <LocationHeader greeting={today} />
      </header>

      <PromoSlot placement="home_top" className="relative z-10 mt-4" />

      <section className="relative mt-4 flex-1 px-4 pb-8">
        {/* ── Featured hero: sponsored winners per niche, or top listings when bidding is off ── */}
        <HeroSlider slides={heroSlides} />
      </section>

      <PromoSlot placement="home_bottom" className="relative z-10 mt-8" />

      {/* Interactive Categories, Local 25km Filter, & Demands Tabs */}
      <FeedInteractiveSection
        categoryCards={HOME_CATEGORIES}
        belowCategories={conciergeEnabled ? <AskXivagoEntry /> : null}
      />
    </main>
  );

  return (
    <>
      {guide}
      <HomeDesignSwitch
        initial={design}
        classic={classic}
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
