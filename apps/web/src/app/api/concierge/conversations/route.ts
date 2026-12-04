import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-response";
import { conciergeUser, isConciergeEnabledFor } from "@/lib/concierge/server";
import { prismaConversationStore } from "@/lib/concierge/store-prisma";

export const dynamic = "force-dynamic";

/** The user's recent assistant chats. */
export async function GET() {
  const user = await conciergeUser();
  if (!user) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
  if (!isConciergeEnabledFor(user.id)) return apiError(404, "NOT_FOUND", "Not found.");
  const conversations = await prismaConversationStore.list(user.id);
  return NextResponse.json({ conversations });
}

/** "Clear history": deletes every assistant chat of the user. Posts and drafts are untouched. */
export async function DELETE() {
  const user = await conciergeUser();
  if (!user) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
  if (!isConciergeEnabledFor(user.id)) return apiError(404, "NOT_FOUND", "Not found.");
  const deleted = await prismaConversationStore.clear(user.id);
  return NextResponse.json({ deleted });
}
