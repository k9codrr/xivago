import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api-response";
import { env } from "@/lib/env";
import { deleteAccount } from "@/lib/account-deletion";
import { notify } from "@/lib/notifications";
import { isDeliverableEmail, isEmailConfigured, sendEmail } from "@/lib/email";
import { legalHref } from "@/lib/legal";

/**
 * Inactive-account clean-up and policy reminders (Privacy Policy s.9,
 * DPDP Rules 2025 r.8, IT Rules 2021 r.3(1)(c)).
 *
 * This REPLACES an old job that deleted every user without an active
 * subscription 30 days after sign-up. It now:
 *  1. warns accounts with no activity for 3 years, 48 hours before erasing;
 *  2. erases those still inactive 48 hours after the warning (through the
 *     normal account-deletion path, which keeps legally required records);
 *  3. reminds active users of the rules at least once every 3 months.
 *
 * Accounts that have never been seen active (lastActiveAt is null, i.e. not
 * signed in since activity tracking started) are never erased by this job.
 * ?dryRun=1 reports what would happen without changing anything.
 */

const DAY = 86_400_000;
const INACTIVE_AFTER_MS = 3 * 365 * DAY;
const NOTICE_MS = 48 * 60 * 60 * 1000;
const REMINDER_EVERY_MS = 90 * DAY;
const BATCH = 50;
const REMINDER_BATCH = 500;

function isAuthorized(req: NextRequest): boolean {
  if (!env.CRON_SECRET) return false;
  return req.headers.get("authorization") === `Bearer ${env.CRON_SECRET}`;
}

async function run(req: NextRequest) {
  if (!isAuthorized(req)) return apiError(401, "UNAUTHORIZED", "Missing or invalid cron secret.");
  const dryRun = req.nextUrl.searchParams.get("dryRun") === "1";
  const now = Date.now();
  const inactiveBefore = new Date(now - INACTIVE_AFTER_MS);

  // 1) Warn: 3 years inactive, not yet warned.
  const toWarn = await prisma.user.findMany({
    where: { role: { not: "ADMIN" }, lastActiveAt: { lt: inactiveBefore }, inactivityNoticeAt: null },
    select: { id: true, email: true, name: true },
    take: BATCH,
  });
  if (!dryRun) {
    for (const u of toWarn) {
      await notify({
        userId: u.id,
        type: "account_notice",
        title: "Your xivago account will be deleted in 48 hours",
        body: "You haven't used xivago for 3 years. Sign in within 48 hours to keep your account.",
        url: "/login",
        entityId: `inactive-${u.id}`,
      }).catch(() => {});
      if (isEmailConfigured() && u.email && isDeliverableEmail(u.email)) {
        const text = `Hi ${u.name},\n\nYou haven't used xivago for 3 years, so under our Privacy Policy we'll delete your account in 48 hours. To keep it, just sign in before then.\n\nBefore it's deleted you can download your data from Settings > Privacy & data.\n\nPrivacy Policy: ${process.env.NEXT_PUBLIC_APP_URL ?? env.NEXTAUTH_URL}${legalHref("privacy")}\n\nxivago`;
        await sendEmail({
          to: u.email,
          subject: "Your xivago account will be deleted in 48 hours",
          text,
          html: text.replace(/\n/g, "<br>"),
        }).catch(() => null);
      }
      await prisma.user.update({ where: { id: u.id }, data: { inactivityNoticeAt: new Date() } });
    }
  }

  // 2) Erase: warned 48h+ ago and still inactive (signing in clears the notice).
  const toErase = await prisma.user.findMany({
    where: {
      role: { not: "ADMIN" },
      lastActiveAt: { lt: inactiveBefore },
      inactivityNoticeAt: { lt: new Date(now - NOTICE_MS) },
    },
    select: { id: true },
    take: BATCH,
  });
  let erased = 0;
  if (!dryRun) {
    for (const u of toErase) {
      try {
        await deleteAccount({ userId: u.id, reason: "INACTIVE_3_YEARS", ipAddress: null, userAgent: null });
        erased++;
      } catch (err) {
        console.error("cron/cleanup-expired-users: could not erase", u.id, err);
      }
    }
  }

  // 3) Quarterly reminder of the rules to people active in the last 90 days.
  const toRemind = await prisma.user.findMany({
    where: {
      isBanned: false,
      lastActiveAt: { gte: new Date(now - REMINDER_EVERY_MS) },
      OR: [{ policyReminderAt: null }, { policyReminderAt: { lt: new Date(now - REMINDER_EVERY_MS) } }],
    },
    select: { id: true },
    take: REMINDER_BATCH,
  });
  if (!dryRun && toRemind.length > 0) {
    for (const u of toRemind) {
      await notify({
        userId: u.id,
        type: "policy_reminder",
        title: "A quick reminder of our rules",
        body: "Be honest, be respectful, and keep payments on xivago. Breaking the rules can get content removed or your account closed.",
        url: "/legal/community-guidelines",
        entityId: `policy-reminder-${new Date(now).toISOString().slice(0, 7)}`,
      }).catch(() => {});
    }
    await prisma.user.updateMany({ where: { id: { in: toRemind.map((u) => u.id) } }, data: { policyReminderAt: new Date(now) } });
  }

  return NextResponse.json({
    ok: true,
    dryRun,
    warned: toWarn.length,
    erased: dryRun ? 0 : erased,
    wouldErase: dryRun ? toErase.length : undefined,
    reminded: toRemind.length,
  });
}

export const GET = run;
export const POST = run;
