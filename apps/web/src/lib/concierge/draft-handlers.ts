import type { DemandCreateInput } from "@/lib/validation/demand";
import { DEMAND_POST_CREDIT_COST } from "@/lib/slot-pricing";
import type { ChatUser } from "@/lib/concierge/chat-handler";
import { draftContentHash, hashToken, issueConfirmToken, verifyConfirmToken } from "@/lib/concierge/confirm-token";
import type { ConciergeData, GeoPoint, StoredDraft } from "@/lib/concierge/data";
import { buildDraftView, evaluateDraft } from "@/lib/concierge/draft";
import { draftPatchSchema } from "@/lib/concierge/schemas";
import { findTool } from "@/lib/concierge/tools";
import { z } from "zod";

/**
 * The only path from a concierge draft to a real post:
 *   1. PATCH  /drafts/:id          user edits on the card (re-validated)
 *   2. POST   /drafts/:id/confirm  user taps "Confirm & post" -> one-time token
 *   3. POST   /drafts/:id/publish  token + T-PIN -> createDemand (same as POST /api/demands)
 * All three are UI-only: the model has no tool that reaches them.
 */

export interface DraftStateStore {
  /** DRAFT|CONFIRMED -> CONFIRMED with this token. False if the draft isn't the user's or is past that. */
  setConfirmToken(id: string, userId: string, tokenHash: string, expiresAt: Date): Promise<boolean>;
  /** Atomically CONFIRMED (with this token) -> PUBLISHING. False if someone else got there first. */
  claimForPublish(id: string, userId: string, tokenHash: string): Promise<boolean>;
  /** PUBLISHING -> CONFIRMED, after a failed publish (e.g. wrong T-PIN), so the user can retry. */
  releaseClaim(id: string, userId: string): Promise<void>;
  markPublished(id: string, userId: string, demandId: string): Promise<void>;
  markDiscarded(id: string, userId: string): Promise<boolean>;
}

export interface DraftHandlerDeps {
  getUser(): Promise<ChatUser | null>;
  isEnabledFor(userId: string): boolean;
  data: ConciergeData;
  state: DraftStateStore;
  secret(): string;
  createDemand(userId: string, input: DemandCreateInput, auth: unknown): Promise<{ demand: { id: string }; creditBalance: number; invoice?: unknown }>;
  /** Maps createDemand's known errors (credits, T-PIN, validation) to a response; null for unknown errors. */
  errorResponse(err: unknown): Response | null;
  now?(): Date;
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
const err = (status: number, code: string, message: string, details?: unknown) =>
  json(status, { error: { code, message, ...(details === undefined ? {} : { details }) } });

const locationSchema = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), label: z.string().max(120).optional() });
const patchBodySchema = z.object({ fields: draftPatchSchema, location: locationSchema.optional() });
const publishBodySchema = z.object({ token: z.string().min(10).max(300), auth: z.unknown() });

export function createDraftHandlers(deps: DraftHandlerDeps) {
  const now = () => deps.now?.() ?? new Date();

  async function load(id: string): Promise<{ user: ChatUser; draft: StoredDraft } | Response> {
    const user = await deps.getUser();
    if (!user) return err(401, "UNAUTHORIZED", "You must be signed in.");
    if (!deps.isEnabledFor(user.id)) return err(404, "NOT_FOUND", "Not found.");
    const draft = await deps.data.getDraft(id, user.id);
    if (!draft) return err(404, "NOT_FOUND", "Draft not found.");
    return { user, draft };
  }

  const view = (d: StoredDraft) => buildDraftView({ ...d, status: d.status === "PUBLISHING" ? "CONFIRMED" : d.status }, now());

  return {
    async get(id: string) {
      const loaded = await load(id);
      if (loaded instanceof Response) return loaded;
      return json(200, { draft: view(loaded.draft) });
    },

    /** Card edits go through draft_post itself, so merging, geocoding and validation stay identical. */
    async patch(id: string, req: Request) {
      const loaded = await load(id);
      if (loaded instanceof Response) return loaded;
      if (!["DRAFT", "CONFIRMED"].includes(loaded.draft.status)) return err(409, "DRAFT_LOCKED", "This draft was already posted.");
      const body = patchBodySchema.safeParse(await req.json().catch(() => null));
      if (!body.success) return err(400, "VALIDATION_ERROR", body.error.issues[0]?.message ?? "Invalid edit.");

      // Editing a confirmed draft drops its token first (updateDraftFields resets to DRAFT).
      const location: GeoPoint | null = body.data.location
        ? { lat: Math.round(body.data.location.lat * 100) / 100, lng: Math.round(body.data.location.lng * 100) / 100, label: body.data.location.label ?? null }
        : null;
      if (loaded.draft.status === "CONFIRMED") await deps.data.updateDraftFields(id, loaded.user.id, loaded.draft.fields);
      const outcome = await findTool("draft_post")!.execute(
        { ...body.data.fields, draftId: id, postType: loaded.draft.postType },
        { userId: loaded.user.id, isAdmin: loaded.user.isAdmin, location, now: now(), conversationId: loaded.draft.conversationId },
        deps.data,
      );
      if (!outcome.ok) return err(400, "VALIDATION_ERROR", outcome.error);
      return json(200, { draft: outcome.output });
    },

    async confirm(id: string) {
      const loaded = await load(id);
      if (loaded instanceof Response) return loaded;
      const { user, draft } = loaded;
      if (!["DRAFT", "CONFIRMED"].includes(draft.status)) return err(409, "DRAFT_LOCKED", "This draft was already posted.");
      const evaluation = evaluateDraft(draft.fields, draft.postType, now());
      if (!evaluation.ready) {
        return err(400, "DRAFT_INCOMPLETE", "Fill in the missing fields first.", { missing: evaluation.missing, invalid: evaluation.invalid });
      }
      const { token, tokenHash, expiresAt } = issueConfirmToken(
        deps.secret(),
        { userId: user.id, draftId: draft.id, contentHash: draftContentHash(draft.fields), credits: DEMAND_POST_CREDIT_COST },
        now().getTime(),
      );
      if (!(await deps.state.setConfirmToken(draft.id, user.id, tokenHash, expiresAt))) {
        return err(409, "DRAFT_LOCKED", "This draft can't be confirmed any more.");
      }
      return json(200, { token, expiresAt: expiresAt.toISOString(), credits: DEMAND_POST_CREDIT_COST });
    },

    async publish(id: string, req: Request) {
      const loaded = await load(id);
      if (loaded instanceof Response) return loaded;
      const { user, draft } = loaded;
      const body = publishBodySchema.safeParse(await req.json().catch(() => null));
      if (!body.success) return err(400, "VALIDATION_ERROR", "Confirm the draft first.");

      if (draft.status === "PUBLISHED") return err(409, "ALREADY_POSTED", "This draft is already posted.", { demandId: draft.demandId });
      if (draft.status !== "CONFIRMED" || draft.confirmTokenHash !== hashToken(body.data.token)) {
        return err(403, "CONFIRM_REQUIRED", "Tap Confirm & post again.");
      }
      if (draft.confirmExpiresAt && draft.confirmExpiresAt.getTime() < now().getTime()) {
        return err(403, "CONFIRM_EXPIRED", "That confirmation expired. Tap Confirm & post again.");
      }
      const check = verifyConfirmToken(
        deps.secret(),
        body.data.token,
        { userId: user.id, draftId: draft.id, contentHash: draftContentHash(draft.fields), credits: DEMAND_POST_CREDIT_COST },
        now().getTime(),
      );
      if (!check.ok) return err(403, "CONFIRM_REQUIRED", "The draft changed. Review it and tap Confirm & post again.");

      const evaluation = evaluateDraft(draft.fields, draft.postType, now());
      if (!evaluation.ready || !evaluation.body) {
        return err(400, "DRAFT_INCOMPLETE", "Fill in the missing fields first.", { missing: evaluation.missing, invalid: evaluation.invalid });
      }

      if (!(await deps.state.claimForPublish(draft.id, user.id, draft.confirmTokenHash))) {
        return err(409, "ALREADY_POSTING", "This draft is already being posted.");
      }
      try {
        const result = await deps.createDemand(user.id, evaluation.body, body.data.auth);
        await deps.state.markPublished(draft.id, user.id, result.demand.id);
        // The invoice lets the T-PIN drawer show its usual receipt.
        return json(201, { demandId: result.demand.id, creditBalance: result.creditBalance, invoice: result.invoice ?? null });
      } catch (e) {
        await deps.state.releaseClaim(draft.id, user.id);
        const mapped = deps.errorResponse(e);
        if (mapped) return mapped;
        throw e;
      }
    },

    async discard(id: string) {
      const loaded = await load(id);
      if (loaded instanceof Response) return loaded;
      if (!(await deps.state.markDiscarded(id, loaded.user.id))) return err(409, "DRAFT_LOCKED", "This draft was already posted.");
      return json(200, { ok: true });
    },
  };
}
