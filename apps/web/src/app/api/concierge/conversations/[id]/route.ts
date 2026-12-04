import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api-response";
import { toDisplayMessages } from "@/lib/concierge/agent";
import { uiPartSchema, type UiPart } from "@/lib/concierge/schemas";
import { conciergeUser, isConciergeEnabledFor } from "@/lib/concierge/server";
import { prismaConversationStore } from "@/lib/concierge/store-prisma";

export const dynamic = "force-dynamic";

function parseParts(raw: unknown): UiPart[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((p) => {
    const parsed = uiPartSchema.safeParse(p);
    return parsed.success ? [parsed.data] : [];
  });
}

/** One chat, as bubbles, to resume it. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await conciergeUser();
  if (!user) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
  if (!isConciergeEnabledFor(user.id)) return apiError(404, "NOT_FOUND", "Not found.");
  const rows = await prismaConversationStore.rows(user.id, id);
  if (!rows) return apiError(404, "NOT_FOUND", "Conversation not found.");
  return NextResponse.json({ conversationId: id, messages: toDisplayMessages(rows, parseParts) });
}
