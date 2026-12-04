import { notFound, redirect } from "next/navigation";
import { ConciergeChat } from "@/components/concierge/concierge-chat";
import { conciergeUser, isConciergeEnabledFor } from "@/lib/concierge/server";

export const metadata = { title: "Ask xivago" };
export const dynamic = "force-dynamic";

/** Full-screen assistant. ?q= starts a chat with that question; ?c= resumes a saved one. */
export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; c?: string | string[] }> }) {
  const user = await conciergeUser();
  if (!user) redirect("/login?callbackUrl=/assistant");
  if (!isConciergeEnabledFor(user.id)) notFound();

  const params = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const q = first(params.q)?.slice(0, 2000);
  const c = first(params.c)?.slice(0, 40);

  return <ConciergeChat initialQuery={q} initialConversationId={c} />;
}
