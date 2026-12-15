import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getParentCategoryById } from "@/lib/categories";
import { categoryHref } from "@/lib/category-selection";
import { getFeaturedSettings, getLiveSponsored, isFeaturedEnabled } from "@/lib/featured";
import { getOptionalUser } from "@/lib/guards";
import { maskDemandAuthor } from "@/lib/demand-privacy";
import { NicheDemands } from "@/components/featured/niche-demands";
import { SponsoredList, type SponsoredItem } from "@/components/featured/sponsored-list";
import { FlowList, FlowRow } from "@/components/category-flow/flow-page";
import { NicheHero } from "@/components/category-flow/niche-hero";
import { alpha, tintFor } from "@/components/home/home-theme";

/**
 * Niche explore page (the hero's "Explore" target): sponsored placements
 * with rank badges when featured bidding is on, the niche's sub categories
 * (Main Category -> Sub Category -> Provider -> Problem flow continues at
 * /niche/[id]/[sub]), then every open demand in the niche, closest first.
 */
export default async function NichePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sub?: string }>;
}) {
  const { id } = await params;
  const { sub } = await searchParams;
  const category = getParentCategoryById(id);
  if (!category) {
    // A sub / provider / problem id used in place of the niche id: send it to its canonical page.
    const canonical = categoryHref(id);
    if (canonical) redirect(canonical);
    notFound();
  }
  // Legacy `?sub=` deep links -> /niche/[id]/[sub]
  if (sub && category.subCategories.some((s) => s.id === sub)) redirect(`/niche/${id}/${sub}`);

  const enabled = isFeaturedEnabled(await getFeaturedSettings());
  const viewer = await getOptionalUser();
  const sponsored: SponsoredItem[] = enabled
    ? JSON.parse(
        JSON.stringify(
          ((await getLiveSponsored(id)).get(id) ?? []).map((s) => ({ ...s, demand: maskDemandAuthor(s.demand, viewer) })),
        ),
      )
    : [];

  const tint = tintFor(id);

  return (
    <main className="relative min-h-dvh bg-black pb-24 text-white antialiased light:bg-neutral-50 light:text-neutral-900">
      {/* Category colour wash behind the header */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{ background: `radial-gradient(ellipse 80% 60% at 50% 0%, ${alpha(tint, 0.28)}, transparent 72%)` }}
      />

      <NicheHero id={category.id} name={category.name} tint={tint} topicCount={category.subCategories.length} />

      {sponsored.length > 0 && (
        <section className="relative mt-8 px-4">
          <SponsoredList items={sponsored} />
        </section>
      )}

      <section className="relative mt-8 px-4">
        <div className="mb-3 flex items-end justify-between gap-3 px-1">
          <div>
            <h2 className="text-[22px] font-bold leading-7 tracking-[-0.02em]">What do you need help with?</h2>
            <p className="mt-0.5 text-[13px] text-white/55 light:text-neutral-500">Tap a topic to see the experts who handle it.</p>
          </div>
          <Link href={`/categories?category=${category.id}`} className="shrink-0 pb-0.5 text-[14px] font-medium text-brand-400">
            Search
          </Link>
        </div>
        <FlowList>
          {category.subCategories.map((sub) => {
            const problems = sub.providers.flatMap((p) => p.problems.map((x) => x.title));
            return (
              <FlowRow
                key={sub.id}
                href={`/niche/${category.id}/${sub.id}`}
                title={sub.name}
                description={sub.subtitle}
                examples={problems.slice(0, 2)}
                more={Math.max(0, problems.length - 2)}
                tint={tint}
              />
            );
          })}
        </FlowList>
      </section>

      <section id="open-posts" className="relative mt-10 scroll-mt-4 px-4">
        <NicheDemands
          nicheId={id}
          filter={{ param: "sub", options: category.subCategories.map((s) => ({ id: s.id, name: s.name })) }}
          excludeIds={sponsored.map((s) => s.demand.id)}
        />
      </section>
    </main>
  );
}
