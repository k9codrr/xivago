import { z } from "zod";

export const DEMAND_REPORT_REASONS = [
  "Fraud or scam",
  "Misleading or fake post",
  "Offensive or inappropriate content",
  "Spam or duplicate",
  "Prohibited service",
  "Something else",
] as const;

export const USER_REPORT_REASONS = [
  "Fraud or scam",
  "Harassment or abusive behaviour",
  "Fake profile or impersonation",
  "Asked to pay outside xivago",
  "Something else",
] as const;

export const MESSAGE_REPORT_REASONS = [
  "Harassment or threats",
  "Scam, fraud or asking for money",
  "Sexual or inappropriate content",
  "Spam",
  "Asked for OTP, password or bank details",
  "Something else",
] as const;

export const COMMUNITY_REPORT_REASONS = [
  "Offensive or inappropriate content",
  "Spam or scams",
  "Misleading information",
  "Something else",
] as const;

export const RATING_REPORT_REASONS = [
  "Fake or paid rating",
  "Not a real interaction",
  "Abusive or contains personal details",
  "Something else",
] as const;

export type GeneralReportTarget = "USER" | "MESSAGE" | "COMMUNITY" | "RATING";

export const GENERAL_REPORT_REASONS: Record<GeneralReportTarget, readonly string[]> = {
  USER: USER_REPORT_REASONS,
  MESSAGE: MESSAGE_REPORT_REASONS,
  COMMUNITY: COMMUNITY_REPORT_REASONS,
  RATING: RATING_REPORT_REASONS,
};

/** Body of POST /api/reports: anything other than a demand (that has its own route). */
export const generalReportSchema = z
  .object({
    target: z.enum(["USER", "MESSAGE", "COMMUNITY", "RATING"]),
    targetId: z.string().trim().min(1).max(40),
    reason: z.string().trim().min(1, "Pick a reason").max(80),
    details: z.string().trim().max(500).optional(),
  })
  .refine((v) => GENERAL_REPORT_REASONS[v.target].includes(v.reason), {
    message: "Pick one of the listed reasons",
    path: ["reason"],
  })
  .refine((v) => v.reason !== "Something else" || (v.details && v.details.length >= 5), {
    message: "Tell us a little more",
    path: ["details"],
  });

export const reportSchema = z
  .object({
    target: z.enum(["DEMAND", "USER"]),
    reason: z.string().trim().min(1, "Pick a reason").max(80),
    details: z.string().trim().max(500).optional(),
  })
  .refine(
    (v) =>
      (v.target === "DEMAND" ? DEMAND_REPORT_REASONS : USER_REPORT_REASONS).includes(
        v.reason as (typeof DEMAND_REPORT_REASONS)[number] & (typeof USER_REPORT_REASONS)[number],
      ),
    { message: "Pick one of the listed reasons", path: ["reason"] },
  )
  .refine((v) => v.reason !== "Something else" || (v.details && v.details.length >= 5), {
    message: "Tell us a little more",
    path: ["details"],
  });

export type ReportInput = z.infer<typeof reportSchema>;

/** Short, human-quotable reference for a report — the tail of its cuid. */
export function reportReference(id: string): string {
  return `R-${id.slice(-8).toUpperCase()}`;
}

/** Short, human-quotable post ID shown on the detail page (OLX-style "Ad ID"). */
export function postReference(id: string): string {
  return id.slice(-10).toUpperCase();
}
