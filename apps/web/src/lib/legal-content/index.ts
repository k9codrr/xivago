import type { LegalSlug } from "@/lib/legal";
import { termsMarkdown } from "./terms";
import { privacyMarkdown } from "./privacy";
import { guidelinesMarkdown } from "./guidelines";
import { creditsMarkdown } from "./credits";
import { grievanceMarkdown } from "./grievance";
import { deleteAccountMarkdown } from "./delete-account";

export const LEGAL_CONTENT: Record<LegalSlug, () => string> = {
  terms: termsMarkdown,
  privacy: privacyMarkdown,
  "community-guidelines": guidelinesMarkdown,
  credits: creditsMarkdown,
  grievance: grievanceMarkdown,
  "delete-account": deleteAccountMarkdown,
};
