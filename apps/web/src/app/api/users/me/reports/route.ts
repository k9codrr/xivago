import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser, UnauthorizedError } from "@/lib/guards";
import { apiError } from "@/lib/api-response";
import { reportReference } from "@/lib/validation/report";

const LABEL: Record<string, string> = {
  DEMAND: "Post",
  USER: "Profile",
  MESSAGE: "Chat message",
  CONVERSATION: "Chat",
  COMMUNITY: "Community",
  RATING: "Rating",
  FORUM_MESSAGE: "Post",
  FORUM_COMMENT: "Comment",
};

/**
 * Reports the signed-in user filed (Settings > My reports), with status and
 * the team's note. Never says who or what was reported beyond the type, so it
 * can't be used to unmask an anonymous poster.
 */
export async function GET() {
  try {
    const me = await requireUser();
    const [reports, forum] = await Promise.all([
      prisma.report.findMany({
        where: { reporterId: me.id },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, targetType: true, reason: true, status: true, createdAt: true, resolvedAt: true, resolutionNote: true },
      }),
      prisma.forumReport.findMany({
        where: { reporterId: me.id },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, targetType: true, reason: true, status: true, createdAt: true },
      }),
    ]);
    const items = [
      ...reports.map((r) => ({
        reference: reportReference(r.id),
        what: LABEL[r.targetType] ?? "Report",
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt,
        resolvedAt: r.resolvedAt,
        note: r.resolutionNote,
      })),
      ...forum.map((r) => ({
        reference: reportReference(r.id),
        what: LABEL[r.targetType === "COMMENT" ? "FORUM_COMMENT" : "FORUM_MESSAGE"],
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt,
        resolvedAt: null,
        note: null,
      })),
    ].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    return NextResponse.json({ reports: items });
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    console.error("users/me/reports GET: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not load your reports.");
  }
}
