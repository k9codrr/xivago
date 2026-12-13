import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Hand } from "lucide-react";
import { prisma } from "@/lib/db";
import { getOptionalUser } from "@/lib/guards";
import { PageHeader } from "@/components/page-header";
import { InterestedPersonRow } from "@/components/interested-people";
import type { InterestedPerson } from "@/lib/offer-interest";

export const metadata = { title: "Interested people" };
export const dynamic = "force-dynamic";

const isVideoUrl = (url: string) => /\.(mp4|webm|mov)(\?.*)?$/i.test(url);

/**
 * For providers: everyone who tapped "Show interest" on their offers, grouped
 * by offer, with a profile link and a Message button on each person.
 */
export default async function InterestsPage() {
  const user = await getOptionalUser();
  if (!user) redirect("/login?callbackUrl=/interests");

  const rows = await prisma.offerInterest.findMany({
    where: { demand: { authorId: user.id }, user: { isBanned: false } },
    orderBy: { updatedAt: "desc" },
    take: 500,
    select: {
      id: true,
      message: true,
      createdAt: true,
      updatedAt: true,
      conversationId: true,
      user: { select: { id: true, name: true, username: true, avatarUrl: true, companyName: true, isVerified: true } },
      demand: { select: { id: true, summary: true, status: true, mediaUrls: true } },
    },
  });

  const groups = new Map<string, { demand: (typeof rows)[number]["demand"]; people: InterestedPerson[] }>();
  for (const { demand, ...r } of rows) {
    const g = groups.get(demand.id) ?? { demand, people: [] };
    g.people.push({ ...r, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() });
    groups.set(demand.id, g);
  }
  const posts = [...groups.values()];

  return (
    <main className="min-h-dvh px-4 pb-28">
      <PageHeader title="Interested people" className="mb-4" />

      <div className="mb-5 flex items-center gap-3 rounded-[20px] bg-gradient-to-br from-[#FFB547] via-[#FF9933] to-[#F0700F] p-4 text-black">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/15">
          <Hand className="h-5 w-5" />
        </span>
        <div>
          <p className="text-[26px] font-extrabold leading-none tabular-nums">{rows.length}</p>
          <p className="mt-1 text-[13px] font-medium text-black/70">
            {rows.length === 1 ? "person has" : "people have"} shown interest in your offers
          </p>
        </div>
      </div>

      {posts.length === 0 ? (
        <p className="rounded-[20px] bg-white/[0.05] p-6 text-center text-[14px] text-white/55 ring-1 ring-white/10 light:bg-black/[0.03] light:text-black/55 light:ring-black/10">
          No one yet. When someone taps &ldquo;Show interest&rdquo; on one of your offers, they&apos;ll show up here and in your chats.
        </p>
      ) : (
        <div className="space-y-4">
          {posts.map(({ demand, people }) => {
            const cover = demand.mediaUrls.find((u) => !isVideoUrl(u));
            return (
              <section key={demand.id} className="rounded-[20px] bg-white/[0.05] px-4 pb-1 pt-3 ring-1 ring-white/10 light:bg-black/[0.03] light:ring-black/10">
                <Link href={`/demands/${demand.id}`} className="flex items-center gap-3 pb-2">
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FFB547] to-[#F0700F] text-[17px] font-extrabold italic text-white">
                      X
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-[15px] font-semibold text-white light:text-neutral-900">{demand.summary}</span>
                    <span className="text-[12.5px] text-white/50 light:text-black/50">
                      {people.length} interested{demand.status !== "OPEN" ? " · closed" : ""}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-white/35 light:text-black/35" />
                </Link>
                <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] light:divide-black/[0.06] light:border-black/[0.06]">
                  {people.map((p) => (
                    <InterestedPersonRow key={p.id} person={p} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
