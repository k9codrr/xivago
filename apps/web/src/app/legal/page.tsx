import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { LegalPage } from "@/components/legal-page";
import { LegalMarkdown } from "@/components/legal/legal-markdown";
import { CHANGE_LOG, LEGAL_PAGES, POLICY_META } from "@/lib/legal";
import { officerList, timelinesTable } from "@/lib/legal-content/shared";

export const metadata = { title: "Policies", description: "xivago's Terms of Use, Privacy Policy, Community Guidelines and other policies." };

export default function LegalHubPage() {
  return (
    <LegalPage title="Policies" showMeta={false}>
      <p>These policies explain how xivago works, what we ask of you, and how we look after your information.</p>

      <section className="space-y-2">
        {LEGAL_PAGES.map((p) => (
          <Link
            key={p.slug}
            href={`/legal/${p.slug}`}
            className="flex items-center gap-3 rounded-2xl bg-neutral-900/80 px-4 py-3.5 ring-1 ring-white/[0.05] transition-colors active:bg-white/[0.04] light:bg-white/80 light:ring-black/5"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-white light:text-neutral-900">{p.title}</span>
              <span className="mt-0.5 block text-[13px] text-neutral-400 light:text-neutral-500">{p.summary}</span>
              {p.slug !== "delete-account" && (
                <span className="mt-1 block text-[11.5px] text-neutral-500">
                  Version {POLICY_META.version} · Last updated {POLICY_META.updated}
                </span>
              )}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-neutral-500" />
          </Link>
        ))}
      </section>

      <section>
        <h2>Key things to know</h2>
        <LegalMarkdown
          source={`- xivago is for adults (18+) in India.
- Requests are posted without your name. Providers who take a response spot see your profile name and photo; phone and email only if you switch on "Share contact".
- Anonymous hides you from other users, not from xivago.
- Provider qualifications and licences are self-declared. Please check them before you hire.
- Payments for services are made directly between users, outside xivago.
- Chats are not end-to-end encrypted. Our safety team reads a chat only when it is reported, to investigate abuse, or when the law requires.
- Posts are the opinions of the users who write them, not xivago's, and are not checked for accuracy.`}
        />
      </section>

      <section>
        <h2>Grievance Officer</h2>
        <LegalMarkdown source={officerList()} />
        <div className="mt-3">
          <LegalMarkdown source={timelinesTable()} />
        </div>
      </section>

      <section>
        <h2>Change log</h2>
        <ul>
          {CHANGE_LOG.map((c) => (
            <li key={c.date + c.policy}>
              <b>{c.date}</b> · {c.policy}: {c.summary}
            </li>
          ))}
        </ul>
      </section>
    </LegalPage>
  );
}
