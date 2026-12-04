import type { DemandCreateInput } from "@/lib/validation/demand";
import { resolveDemandCategory, type DemandCategoryFields } from "@/lib/category-selection";
import { isKnownTag, normalizeTag } from "@/lib/category-tags.server";
import { customTagError } from "@/lib/custom-tags";

/**
 * The checks POST /api/demands runs after `demandCreateSchema` and before
 * touching the database: category tree, tags and the custom provider name.
 * Shared with the concierge's draft validator so both reject the same input
 * with the same message. No DB access here.
 */

export interface CheckedDemandFields {
  category: DemandCategoryFields;
  tags: string[];
  customProviderName: string | null;
}

export type DemandFieldsResult =
  | { ok: true; value: CheckedDemandFields }
  | { ok: false; code: "INVALID_CATEGORY" | "INVALID_TAGS" | "INVALID_PROVIDER"; field: string; message: string };

export function checkDemandFields(data: DemandCreateInput): DemandFieldsResult {
  const categoryPick = resolveDemandCategory(data);
  if (!categoryPick.ok) return { ok: false, code: "INVALID_CATEGORY", field: "categorySubId", message: categoryPick.message };

  const tags = Array.from(new Set(data.tags.map(normalizeTag)));
  // Workbook tags are always fine; anything else is a custom tag and must pass the custom rules.
  for (const tag of tags) {
    if (isKnownTag(tag)) continue;
    const problem = customTagError(tag);
    if (problem) return { ok: false, code: "INVALID_TAGS", field: "tags", message: `"${tag}": ${problem}.` };
  }

  // A typed provider type follows the custom tag rules, and replaces a picked one.
  const customProviderName = data.customProviderName?.trim().replace(/\s+/g, " ") || null;
  if (customProviderName) {
    const problem = customTagError(customProviderName.toLowerCase());
    if (problem) {
      return {
        ok: false,
        code: "INVALID_PROVIDER",
        field: "customProviderName",
        message: `"${customProviderName}": ${problem.replace(/tags/gi, "names")}.`,
      };
    }
  }

  return { ok: true, value: { category: categoryPick.value, tags, customProviderName } };
}
