import { getOptionalUser } from "@/lib/guards";
import { AppHeader } from "@/components/app-header";
import { FeedInteractiveSection } from "@/components/feed-interactive-section";
import { ListFilterIcon } from "@animateicons/react/lucide";
import { HeroSlider, type HeroSlideData } from "@/components/featured/hero-slider";
import { getHeroSlides } from "@/lib/featured";
import { maskDemandAuthor } from "@/lib/demand-privacy";
import { ScrollToTop } from "@/components/scroll-to-top";
import { LocationHeader } from "@/components/location-header";

import { HOME_CATEGORIES } from "@/lib/home-categories";
import { AskXivagoEntry } from "@/components/concierge/ask-xivago-entry";
import { isConciergeEnabledFor } from "@/lib/concierge/server";

export default async function FeedTabs() {
  const user = await getOptionalUser();
  if (!user) return null;

  // Dates → strings for the client component.
  const slides = (await getHeroSlides()).slides.map((s) =>
    s.demand ? { ...s, demand: maskDemandAuthor(s.demand, user) } : s,
  );
  const heroSlides: HeroSlideData[] = JSON.parse(JSON.stringify(slides));

  const hourIST = Number(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }),
  );
  const firstName = (user.name ?? "").trim().split(/\s+/)[0] ?? "";
  const greeting = hourIST < 12 ? "Good morning" : hourIST < 17 ? "Good afternoon" : "Good evening";
  const today = firstName ? `${greeting}, ${firstName}` : greeting;

  return (
    <main
      className="relative flex h-full min-h-dvh max-h-full flex-col bg-black pt-0 text-white antialiased selection:bg-brand-600/40"
    >
      <ScrollToTop path="/" />
      {/* One quiet key light from above instead of coloured blur blobs */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgb(99_102_241/0.14),transparent_70%)]"
      />

      {/* ── Navigation bar ── */}
      <header className="relative z-50 w-full px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <AppHeader
          user={{
            name: user.name ?? "",
            handle: (user as { handle?: string }).handle ?? (user.name ? user.name.toLowerCase().replace(/\s+/g, "") : "user"),
            avatarUrl: user.image ?? "/icons/avatar-placeholder.svg",
            followingCount: (user as { followingCount?: number }).followingCount ?? 0,
            followerCount: (user as { followerCount?: number }).followerCount ?? 0,
            isPro: user.isPro ?? false,
          }}
        />

        {/* Large title with user location */}
        <LocationHeader greeting={today} />

        {isConciergeEnabledFor(user.id) && (
          <div className="mt-3">
            <AskXivagoEntry />
          </div>
        )}
      </header>

      <section className="relative mt-4 flex-1 px-4 pb-8">
        {/* ── Featured hero: sponsored winners per niche, or top listings when bidding is off ── */}
        <HeroSlider slides={heroSlides} />
      </section>

      {/* Interactive Categories, Local 25km Filter, & Demands Tabs */}
      <FeedInteractiveSection categoryCards={HOME_CATEGORIES} />
    </main>
  );
}
