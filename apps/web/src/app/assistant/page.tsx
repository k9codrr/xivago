import { notFound, redirect } from "next/navigation";
import { ConciergeChat } from "@/components/concierge/concierge-chat";
import { isChatMode } from "@/lib/concierge/modes";
import { conciergeUser, isConciergeEnabledFor } from "@/lib/concierge/server";
import { prismaConversationStore } from "@/lib/concierge/store-prisma";

export const metadata = { title: "Ask xivago" };
export const dynamic = "force-dynamic";

/** A chat used within this long reopens by itself, so people carry on where they stopped. */
const RESUME_WITHIN_MS = 24 * 60 * 60 * 1000;

type Params = { q?: string | string[]; c?: string | string[]; mode?: string | string[]; new?: string | string[] };

/**
 * Full-screen assistant.
 *   ?c=<id>      open that saved chat
 *   ?q=<text>    start a new chat with this question (from Home)
 *   ?mode=<m>    start a new chat in a mode: find | work | request | offer
 *   ?new=1       start empty
 *   (nothing)    reopen the latest chat if it was used in the last 24 hours
 */
export default async function AssistantPage({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await conciergeUser();
  if (!user) redirect("/login?callbackUrl=/assistant");
  if (!isConciergeEnabledFor(user.id)) notFound();

  const params = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const q = first(params.q)?.trim().slice(0, 2000) || undefined;
  const rawMode = first(params.mode);
  const mode = isChatMode(rawMode) ? rawMode : undefined;
  let c = first(params.c)?.slice(0, 40) || undefined;

  if (!c && !q && !mode && !first(params.new)) {
    const [latest] = await prismaConversationStore.list(user.id);
    if (latest && Date.now() - latest.updatedAt.getTime() < RESUME_WITHIN_MS) c = latest.id;
  }

  // key: a different chat or question from a link remounts the screen cleanly.
  return <ConciergeChat key={`${c ?? ""}|${q ?? ""}|${mode ?? ""}`} initialQuery={q} initialConversationId={c} initialMode={mode} />;
}
