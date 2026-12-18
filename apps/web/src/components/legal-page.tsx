import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { CONTACTS, GRIEVANCE_OFFICER, LEGAL_PAGES, POLICY_META } from "@/lib/legal";

/** Where users write about privacy, data and grievances (see lib/legal.ts). */
export const LEGAL_CONTACT_EMAIL = CONTACTS.privacy;
/** Must match POLICY_VERSION's date in lib/consent.ts. */
export const LEGAL_LAST_UPDATED = POLICY_META.updated;

export function LegalPage({
  title,
  children,
  showMeta = true,
  current,
}: {
  title: string;
  children: ReactNode;
  /** Version / effective date line under the title. */
  showMeta?: boolean;
  /** Slug of this page, to leave it out of the "Other policies" list. */
  current?: string;
}) {
  return (
    <main className="px-5 pb-28 pt-[max(env(safe-area-inset-top),1.5rem)] text-neutral-200 light:text-neutral-800">
      <Link href={current ? "/legal" : "/"} className="mb-4 inline-flex items-center gap-0.5 text-sm text-neutral-400 hover:text-white light:text-neutral-500 light:hover:text-neutral-900">
        <ChevronLeft className="h-4 w-4" /> {current ? "All policies" : "Back"}
      </Link>
      <h1 className="text-2xl font-bold text-white light:text-neutral-900">{title}</h1>
      {showMeta && (
        <p className="mt-1 text-xs text-neutral-500">
          Version {POLICY_META.version} · Effective {POLICY_META.effective} · Last updated {POLICY_META.updated}
        </p>
      )}
      <div className="mt-6 space-y-6 text-[14px] leading-relaxed [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-white [&_li]:ml-4 [&_li]:list-disc [&_ul]:space-y-1 light:[&_h2]:text-neutral-900">
        {children}
      </div>

      {current && (
        <footer className="mt-12 border-t border-white/[0.08] pt-6 text-[13px] text-neutral-400 light:border-black/[0.08] light:text-neutral-500">
          <p className="font-semibold text-neutral-300 light:text-neutral-700">Other policies</p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
            {LEGAL_PAGES.filter((p) => p.slug !== current).map((p) => (
              <li key={p.slug} className="!ml-0 !list-none">
                <Link href={`/legal/${p.slug}`} className="underline underline-offset-2">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4">
            Questions or complaints: {GRIEVANCE_OFFICER.designation},{" "}
            <a href={`mailto:${GRIEVANCE_OFFICER.email}`} className="underline">
              {GRIEVANCE_OFFICER.email}
            </a>
            . We acknowledge every complaint within 24 hours.
          </p>
        </footer>
      )}
    </main>
  );
}
