import { isBlockedEitherWay } from "@/lib/blocks";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { publicEnv } from "@/lib/env";
import { getOptionalUser, requireUser, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError, apiValidationError } from "@/lib/api-response";
import { notifyOfferInterest } from "@/lib/notifications";
import { INTEREST_MESSAGE_MAX, type InterestedPerson } from "@/lib/offer-interest";

const PERSON_SELECT = {
  id: true,
  name: true,
  username: true,
  avatarUrl: true,
  companyName: true,
  isVerified: true,
} as const;

const bodySchema = z.object({
  message: z.string().trim().min(1, "Write a message or pick one.").max(INTEREST_MESSAGE_MAX),
});

/**
 * GET: the post's author gets everyone who showed interest (newest first);
 * anyone else gets whether they already have.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getOptionalUser();
  const demand = await prisma.demand.findUnique({ where: { id }, select: { authorId: true } });
  if (!demand) return apiError(404, "NOT_FOUND", "This post doesn't exist.");
  if (!user) return NextResponse.json({ mine: null });

  if (demand.authorId !== user.id) {
    const mine = await prisma.offerInterest.findUnique({
      where: { demandId_userId: { demandId: id, userId: user.id } },
      select: { message: true, updatedAt: true, conversationId: true },
    });
    return NextResponse.json({ mine });
  }

  const rows = await prisma.offerInterest.findMany({
    where: { demandId: id, user: { isBanned: false } },
    orderBy: { updatedAt: "desc" },
    take: 200,
    select: {
      id: true,
      message: true,
      createdAt: true,
      updatedAt: true,
      conversationId: true,
      user: { select: PERSON_SELECT },
    },
  });
  const interests: InterestedPerson[] = rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
  return NextResponse.json({ count: interests.length, interests });
}

/**
 * POST: "Show interest" on an offer post. Records the interest, opens (or
 * reuses) a chat with the provider and sends the picked message there with a
 * link to the post, which the chat renders as a post preview card. The
 * provider gets an in-app notification, a push and an email.
 *
 * The provider advertised the offer, so this chat opens as a normal chat
 * (not a message request) and they can reply straight away.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await requireUser();

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);
    const { message } = parsed.data;

    const demand = await prisma.demand.findUnique({
      where: { id },
      select: { id: true, authorId: true, postType: true, status: true, author: { select: { isBanned: true } } },
    });
    if (!demand || demand.author.isBanned) return apiError(404, "NOT_FOUND", "This post doesn't exist.");
    if (demand.postType !== "PROMOTE") return apiError(400, "NOT_AN_OFFER", "You can only show interest in offers.");
    if (demand.status !== "OPEN") return apiError(410, "GONE", "This offer is no longer open.");
    if (demand.authorId === user.id) return apiError(400, "OWN_POST", "This is your own offer.");

    // Any chat these two already have, else a new direct one.
    let conversation = await prisma.conversation.findFirst({
      where: {
        OR: [
          { buyerId: user.id, bidderId: demand.authorId },
          { buyerId: demand.authorId, bidderId: user.id },
        ],
      },
      select: { id: true, status: true },
      orderBy: { createdAt: "desc" },
    });
    if (conversation?.status === "DECLINED") {
      return apiError(403, "REQUEST_DECLINED", "This provider isn't taking messages from you.");
    }
    if (await isBlockedEitherWay(user.id, demand.authorId)) {
      return apiError(403, "USER_BLOCKED", "You can't message this provider.");
    }
    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: { demandId: null, buyerId: user.id, bidderId: demand.authorId, status: "ACTIVE", acceptedAt: new Date() },
        select: { id: true, status: true },
      });
    } else if (conversation.status === "PENDING") {
      conversation = await prisma.conversation.update({
        where: { id: conversation.id },
        data: { status: "ACTIVE", acceptedAt: new Date() },
        select: { id: true, status: true },
      });
    }

    const link = `${publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/demands/${demand.id}`;
    await prisma.$transaction([
      prisma.message.create({
        data: { conversationId: conversation.id, senderId: user.id, text: `${message}\n${link}` },
      }),
      prisma.offerInterest.upsert({
        where: { demandId_userId: { demandId: demand.id, userId: user.id } },
        create: { demandId: demand.id, userId: user.id, message, conversationId: conversation.id },
        update: { message, conversationId: conversation.id },
      }),
    ]);

    void notifyOfferInterest({
      demandId: demand.id,
      providerId: demand.authorId,
      interestedUserId: user.id,
      conversationId: conversation.id,
      message,
    });

    return NextResponse.json({ ok: true, conversationId: conversation.id });
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
    console.error("demands/[id]/interest POST: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not send your interest. Please try again.");
  }
}
