import type { DemandStatus, Prisma } from "@prisma/client";
import type { ConciergeDemandRow, ConciergeProviderRow } from "@/lib/concierge/queries";
import type { DraftFields } from "@/lib/concierge/schemas";

/**
 * Everything the concierge tools read or write, behind one interface so the
 * tools can be unit-tested with in-memory fakes. The Prisma implementation
 * lives in data-prisma.ts (server-only).
 */

export interface GeoPoint {
  lat: number;
  lng: number;
  label?: string | null;
}

export interface MyContextRow {
  name: string;
  location: string | null;
  interestCategoryIds: string[];
  categorySubIds: string[];
  creditBalance: number;
  hasTpin: boolean;
  openPosts: Array<{
    id: string;
    postType: "PROMOTE" | "REQUIREMENT";
    summary: string;
    maxSlots: number;
    bidCount: number;
  }>;
}

export interface StoredDraft {
  id: string;
  userId: string;
  conversationId: string | null;
  postType: "request" | "offer";
  fields: DraftFields;
  status: string;
  demandId: string | null;
  confirmTokenHash: string | null;
  confirmExpiresAt: Date | null;
}

export interface ConciergeData {
  /** Post statuses the feed hides (HIDDEN_FROM_FEED). */
  hiddenStatuses: DemandStatus[];
  findPosts(where: Prisma.DemandWhereInput, take: number): Promise<ConciergeDemandRow[]>;
  findPost(id: string): Promise<ConciergeDemandRow | null>;
  findProviders(where: Prisma.UserWhereInput, take: number): Promise<ConciergeProviderRow[]>;
  findProvider(id: string): Promise<(ConciergeProviderRow & { isBanned: boolean }) | null>;
  getMyContext(userId: string): Promise<MyContextRow | null>;
  /** Place name -> point in India. Null when not found or the geocoder is down. */
  geocode(place: string, near?: GeoPoint | null): Promise<GeoPoint | null>;
  createDraft(input: { userId: string; conversationId: string | null; postType: "request" | "offer"; fields: DraftFields }): Promise<StoredDraft>;
  getDraft(id: string, userId: string): Promise<StoredDraft | null>;
  updateDraftFields(id: string, userId: string, fields: DraftFields): Promise<StoredDraft | null>;
}
