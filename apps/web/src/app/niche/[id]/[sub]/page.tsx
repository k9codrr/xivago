import { notFound, redirect } from "next/navigation";
import { getSubCategoryById } from "@/lib/categories";
import { NicheDemands } from "@/components/featured/niche-demands";
import { FlowList, FlowPage, FlowRow, industryHref } from "@/components/category-flow/flow-page";
import { tintFor } from "@/components/home/home-theme";
import { IndustryBadges } from "@/components/category-flow/chips";

/** Sub category level: industries, provider types, then open demands in this sub category. */
export default async function SubCategoryPage({ params }: { params: Promise<{ id: string; sub: string }> }) {
  const { id, sub: subId } = await params;
  const found = getSubCategoryById(decodeURIComponent(subId));
  if (!found) notFound();
  const { parent, sub } = found;
  if (parent.id !== id) redirect(`/niche/${parent.id}/${sub.id}`);
  const tint = tintFor(parent.id);

  return (
    <FlowPage
      backHref={`/niche/${parent.id}`}
      crumbs={[{ label: parent.name, href: `/niche/${parent.id}` }]}
      title={sub.name}
      subtitle={sub.subtitle}
    >
      <section className="relative mt-4 px-4">
        <IndustryBadges industries={sub.industries} tone="dark" hrefFor={industryHref} />
      </section>

      <section className="relative mt-6 px-4">
        <div className="mb-3 px-1">
          <h2 className="text-[22px] font-bold leading-7 tracking-[-0.02em]">Which expert do you need?</h2>
          <p className="mt-0.5 text-[13px] text-white/55 light:text-neutral-500">Each one lists the problems they solve.</p>
        </div>
        <FlowList>
          {sub.providers.map((provider) => (
            <FlowRow
              key={provider.id}
              href={`/niche/${parent.id}/${sub.id}/${provider.id}`}
              title={provider.name}
              examples={provider.problems.slice(0, 3).map((p) => p.title)}
              more={Math.max(0, provider.problems.length - 3)}
              tint={tint}
            />
          ))}
        </FlowList>
      </section>

      <section id="open-posts" className="relative mt-10 scroll-mt-4 px-4">
        <NicheDemands
          nicheId={parent.id}
          fixed={{ sub: sub.id }}
          filter={{ param: "provider", options: sub.providers.map((p) => ({ id: p.id, name: p.name })) }}
          excludeIds={[]}
        />
      </section>
    </FlowPage>
  );
}
