import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@slotbook/db";
import { prisma } from "@/lib/db";
import { requireUser, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError, apiValidationError } from "@/lib/api-response";
import { generalReportSchema, reportReference } from "@/lib/validation/report";

/** Messages kept with a chat report: the reported one and up to this many before it. */
const CONTEXT_MESSAGES = 5;

/**
 * Report a user (profile), a chat message, a community or a rating. Demands
 * and forum posts/comments have their own routes. The reported user is
 * resolved here, never sent by the client. A chat report keeps a copy of the
 * reported message and the ones before it, so the review still works if the
 * sender deletes them (Terms of Use s.10.4).
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }
    const parsed = generalReportSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);
    const { target, targetId, reason, details } = parsed.data;

    let reportedUserId: string | null = null;
    let snapshot: Prisma.InputJsonValue | undefined;

    if (target === "USER") {
      const u = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
      if (!u) return apiError(404, "NOT_FOUND", "This account doesn't exist.");
      reportedUserId = u.id;
    } else if (target === "MESSAGE") {
      const msg = await prisma.message.findUnique({
        where: { id: targetId },
        select: {
          id: true,
          senderId: true,
          text: true,
          createdAt: true,
          conversationId: true,
          attachments: { select: { url: true, contentType: true } },
          conversation: { select: { buyerId: true, bidderId: true } },
        },
      });
      if (!msg) return apiError(404, "NOT_FOUND", "This message doesn't exist.");
      const { buyerId, bidderId } = msg.conversation;
      if (user.id !== buyerId && user.id !== bidderId) return apiError(403, "FORBIDDEN", "You aren't in this chat.");
      reportedUserId = msg.senderId;
      const before = await prisma.message.findMany({
        where: { conversationId: msg.conversationId, createdAt: { lt: msg.createdAt } },
        orderBy: { createdAt: "desc" },
        take: CONTEXT_MESSAGES,
        select: { id: true, senderId: true, text: true, createdAt: true, attachments: { select: { url: true, contentType: true } } },
      });
      snapshot = {
        conversationId: msg.conversationId,
        messages: [...before.reverse(), msg].map((m) => ({
          id: m.id,
          senderId: m.senderId,
          text: m.text,
          createdAt: m.createdAt.toISOString(),
          attachments: m.attachments,
        })),
      };
    } else if (target === "COMMUNITY") {
      const c = await prisma.community.findUnique({ where: { id: targetId }, select: { id: true, name: true } });
      if (!c) return apiError(404, "NOT_FOUND", "This community doesn't exist.");
      snapshot = { name: c.name };
    } else {
      const r = await prisma.rating.findUnique({
        where: { id: targetId },
        select: { id: true, raterId: true, comment: true, createdAt: true },
      });
      if (!r) return apiError(404, "NOT_FOUND", "This rating doesn't exist.");
      reportedUserId = r.raterId;
      snapshot = { comment: r.comment, createdAt: r.createdAt.toISOString() };
    }

    if (reportedUserId === user.id) return apiError(400, "SELF_REPORT", "You can't report yourself.");

    const existing = await prisma.report.findFirst({
      where: { reporterId: user.id, targetType: target, targetId, status: "OPEN" },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({
        ok: true,
        reference: reportReference(existing.id),
        message: "You've already reported this. Our team is reviewing it.",
      });
    }

    const report = await prisma.report.create({
      data: {
        targetType: target,
        targetId,
        reportedUserId,
        reporterId: user.id,
        reason,
        details: details || null,
        snapshot,
      },
      select: { id: true },
    });
    return NextResponse.json(
      { ok: true, reference: reportReference(report.id), message: "Thanks. Our team will take a look." },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "Sign in to report.");
    if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
    console.error("reports POST: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not submit your report.");
  }
}
