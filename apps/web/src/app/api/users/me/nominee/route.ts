import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser, UnauthorizedError } from "@/lib/guards";
import { apiError, apiValidationError } from "@/lib/api-response";

/**
 * Nominee (DPDP Act s.14): someone who can exercise the user's data rights if
 * they die or can't act. One per user; the nominee isn't told until they act.
 */

const nomineeSchema = z
  .object({
    name: z.string().trim().min(2, "Enter their full name").max(80),
    relationship: z.string().trim().min(2, "Enter how they're related to you").max(40),
    email: z.string().trim().toLowerCase().email("Enter a valid email").max(120).optional().or(z.literal("")),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ]{10,15}$/, "Enter a valid phone number")
      .optional()
      .or(z.literal("")),
  })
  .refine((d) => Boolean(d.email || d.phone), { message: "Add an email or a phone number", path: ["email"] });

const SELECT = { name: true, relationship: true, email: true, phone: true, updatedAt: true } as const;

function fail(err: unknown, what: string) {
  if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
  console.error(`users/me/nominee ${what}: unexpected error`, err);
  return apiError(500, "INTERNAL_ERROR", "Could not update your nominee.");
}

export async function GET() {
  try {
    const me = await requireUser();
    const nominee = await prisma.nominee.findUnique({ where: { userId: me.id }, select: SELECT });
    return NextResponse.json({ nominee });
  } catch (err) {
    return fail(err, "GET");
  }
}

export async function PUT(req: NextRequest) {
  try {
    const me = await requireUser();
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }
    const parsed = nomineeSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);
    const data = {
      name: parsed.data.name,
      relationship: parsed.data.relationship,
      email: parsed.data.email || null,
      phone: parsed.data.phone?.replace(/\s+/g, "") || null,
    };
    const nominee = await prisma.nominee.upsert({
      where: { userId: me.id },
      create: { userId: me.id, ...data },
      update: data,
      select: SELECT,
    });
    return NextResponse.json({ nominee });
  } catch (err) {
    return fail(err, "PUT");
  }
}

export async function DELETE() {
  try {
    const me = await requireUser();
    await prisma.nominee.deleteMany({ where: { userId: me.id } });
    return NextResponse.json({ nominee: null });
  } catch (err) {
    return fail(err, "DELETE");
  }
}
