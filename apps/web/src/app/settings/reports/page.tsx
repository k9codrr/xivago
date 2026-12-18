"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Flag, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Group } from "@/components/settings/settings-form";
import { cn } from "@/lib/utils";

interface MyReport {
  reference: string;
  what: string;
  reason: string;
  status: string;
  createdAt: string;
  resolvedAt: string | null;
  note: string | null;
}

const STATUS: Record<string, { label: string; cls: string }> = {
  OPEN: { label: "Under review", cls: "bg-amber-500/15 text-amber-400" },
  PENDING: { label: "Under review", cls: "bg-amber-500/15 text-amber-400" },
  RESOLVED: { label: "Action taken", cls: "bg-emerald-500/15 text-emerald-400" },
  ACTIONED: { label: "Action taken", cls: "bg-emerald-500/15 text-emerald-400" },
  DISMISSED: { label: "Closed, no action", cls: "bg-white/10 text-neutral-400" },
};

function pretty(reason: string) {
  return reason.charAt(0) + reason.slice(1).toLowerCase().replace(/_/g, " ");
}

/** Settings > My reports: every report you've made, its reference number and outcome. */
export default function MyReportsPage() {
  const [reports, setReports] = useState<MyReport[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("/api/users/me/reports")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { reports: MyReport[] }) => setReports(d.reports))
      .catch(() => setError(true));
  }, []);

  return (
    <main className="min-h-dvh bg-black px-4 pb-12 text-white light:bg-neutral-50 light:text-neutral-900">
      <PageHeader title="My reports" fallbackHref="/settings" />
      <div className="pt-4">
        {error ? (
          <p className="py-10 text-center text-sm text-neutral-500">Couldn&apos;t load your reports.</p>
        ) : reports === null ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
          </div>
        ) : reports.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <Flag className="h-8 w-8 text-neutral-600" />
            <p className="mt-3 text-[15px] font-medium">No reports yet</p>
            <p className="mt-1 max-w-xs text-[13px] text-neutral-500">
              If you report a post, profile, message, comment or rating, you can follow it here.
            </p>
          </div>
        ) : (
          <Group
            footer="We aim to review reports within 24 hours. Not happy with an outcome? Contact our Grievance Officer with the reference number."
          >
            {reports.map((r) => {
              const st = STATUS[r.status] ?? STATUS.OPEN!;
              return (
                <div key={r.reference} className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-[15px] font-medium">
                      {r.what} · {pretty(r.reason)}
                    </p>
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", st.cls)}>{st.label}</span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-neutral-500">
                    {r.reference} · {new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                  {r.note && <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-300 light:text-neutral-700">{r.note}</p>}
                </div>
              );
            })}
          </Group>
        )}
        <p className="px-4 text-[12px] text-neutral-600 light:text-neutral-400">
          <Link href="/legal/grievance" className="underline underline-offset-2">
            Grievances &amp; appeals
          </Link>
        </p>
      </div>
    </main>
  );
}
