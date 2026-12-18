"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Loader2, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Group, Row } from "@/components/settings/settings-form";
import { getPurposeConsents, savePurposeConsent } from "@/components/purpose-consent";
import { CONSENT_PURPOSES, WITHDRAWABLE_PURPOSES, type ConsentPurpose } from "@/lib/consent-purposes";
import { POLICY_META } from "@/lib/legal";
import { cn } from "@/lib/utils";

interface Nominee {
  name: string;
  relationship: string;
  email: string | null;
  phone: string | null;
}

const PURPOSE_HINT: Partial<Record<ConsentPurpose, string>> = {
  MARKETING: "Occasional news, tips and offers by email or notification. Account and safety messages still come.",
  AI_ASSISTANT: "Lets Ask xivago read what you type to help you. Turning this off stops new AI chats.",
  REQUEST_SHARING:
    "Lets providers who take a spot on your request see your contact details. Turning this off means you can't post new requests; providers who already took a spot keep what they saw.",
  PROVIDER_DECLARATION:
    "Your declaration that you're allowed to offer your services. Turning this off means you can't post new offers.",
};

/**
 * Settings > Privacy & data (DPDP Act ss.6, 11–14): download your data, see
 * and withdraw each consent as easily as it was given, name a nominee, and
 * delete the account.
 */
export default function PrivacyDataPage() {
  const [consents, setConsents] = useState<Record<string, boolean> | null>(null);
  const [saving, setSaving] = useState<ConsentPurpose | null>(null);

  useEffect(() => {
    void getPurposeConsents().then((c) => setConsents(c as Record<string, boolean>));
  }, []);

  async function toggle(purpose: ConsentPurpose, granted: boolean) {
    setSaving(purpose);
    const ok = await savePurposeConsent({
      purpose,
      granted,
      source: "SETTINGS",
      checkboxEvents: [{ action: granted ? "checked" : "unchecked", at: new Date().toISOString() }],
    });
    setSaving(null);
    if (!ok) {
      toast.error("Couldn't save. Please try again.");
      return;
    }
    setConsents((c) => ({ ...(c ?? {}), [purpose]: granted }));
    toast.success(granted ? "Turned on" : "Turned off. We've stopped using your data for this.");
  }

  return (
    <main className="min-h-dvh bg-black px-4 pb-12 text-white light:bg-neutral-50 light:text-neutral-900">
      <PageHeader title="Privacy & data" fallbackHref="/settings" />

      <div className="pt-4">
        <Group title="Your data" footer="A JSON file with everything we hold about your account. Passwords and security tokens are never included.">
          <Row icon={Download} tint="from-sky-400 to-blue-600" label="Download my data" href="/api/users/me/export" />
        </Group>

        <Group
          title="What you've agreed to"
          footer="You can change these at any time. Turning one off stops future use; it doesn't undo what already happened."
        >
          {WITHDRAWABLE_PURPOSES.map((purpose) => {
            const on = Boolean(consents?.[purpose]);
            return (
              <div key={purpose} className="flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">{CONSENT_PURPOSES[purpose].title}</p>
                  {PURPOSE_HINT[purpose] && (
                    <p className="mt-0.5 text-[12.5px] leading-relaxed text-neutral-500">{PURPOSE_HINT[purpose]}</p>
                  )}
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={CONSENT_PURPOSES[purpose].title}
                  disabled={consents === null || saving !== null}
                  onClick={() => void toggle(purpose, !on)}
                  className={cn(
                    "relative mt-0.5 h-[30px] w-[50px] shrink-0 rounded-full transition-colors disabled:opacity-60",
                    on ? "bg-brand-600" : "bg-neutral-700 light:bg-neutral-300",
                  )}
                >
                  {saving === purpose ? (
                    <Loader2 className="absolute inset-0 m-auto h-4 w-4 animate-spin text-white" />
                  ) : (
                    <span
                      className={cn(
                        "absolute top-[3px] h-6 w-6 rounded-full bg-white shadow transition-[left]",
                        on ? "left-[23px]" : "left-[3px]",
                      )}
                    />
                  )}
                </button>
              </div>
            );
          })}
        </Group>

        <NomineeSection />

        <Group title="Policies" footer={`You accepted version ${POLICY_META.version} (effective ${POLICY_META.effective}).`}>
          <Row icon={UserRound} tint="from-blue-400 to-indigo-600" label="Privacy Policy" href="/legal/privacy" />
          <Row icon={UserRound} tint="from-violet-400 to-purple-600" label="Grievances & contact" href="/legal/grievance" />
        </Group>

        <Group title="Leave xivago">
          <Row icon={Trash2} tint="from-red-500 to-red-700" label="Delete account" danger href="/settings?panel=delete" />
        </Group>
        <p className="-mt-5 px-4 text-[12px] leading-relaxed text-neutral-600 light:text-neutral-400">
          Deleting removes your profile and posts. We keep payment and tax records, and some safety records, for as long as
          the law requires. <Link href="/legal/delete-account" className="underline underline-offset-2">How deletion works</Link>
        </p>
      </div>
    </main>
  );
}

function NomineeSection() {
  const [nominee, setNominee] = useState<Nominee | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", relationship: "", email: "", phone: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/users/me/nominee")
      .then((r) => (r.ok ? r.json() : { nominee: null }))
      .then((d: { nominee: Nominee | null }) => setNominee(d.nominee))
      .catch(() => setNominee(null));
  }, []);

  function startEdit() {
    setForm({
      name: nominee?.name ?? "",
      relationship: nominee?.relationship ?? "",
      email: nominee?.email ?? "",
      phone: nominee?.phone ?? "",
    });
    setEditing(true);
  }

  async function save() {
    setBusy(true);
    const res = await fetch("/api/users/me/nominee", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      toast.error(data?.error?.details?.[0]?.message ?? data?.error?.message ?? "Couldn't save your nominee.");
      return;
    }
    setNominee(data.nominee);
    setEditing(false);
    toast.success("Nominee saved");
  }

  async function remove() {
    setBusy(true);
    const res = await fetch("/api/users/me/nominee", { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      toast.error("Couldn't remove your nominee.");
      return;
    }
    setNominee(null);
    setEditing(false);
  }

  const input =
    "w-full rounded-xl bg-white/[0.06] px-3 py-2.5 text-[15px] outline-none placeholder:text-neutral-500 focus:ring-1 focus:ring-brand-500 light:bg-black/[0.04]";

  return (
    <Group
      title="Nominee"
      footer="Someone who can use your data rights (like deleting your account) if you die or can't act yourself. They aren't told until they contact us."
    >
      {nominee === undefined ? (
        <div className="flex justify-center py-4">
          <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
        </div>
      ) : editing ? (
        <div className="space-y-2.5 p-4">
          <input className={input} placeholder="Full name" value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input
            className={input}
            placeholder="Relationship (e.g. Mother, Spouse)"
            value={form.relationship}
            maxLength={40}
            onChange={(e) => setForm({ ...form, relationship: e.target.value })}
          />
          <input className={input} type="email" placeholder="Email" value={form.email} maxLength={120} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className={input} type="tel" placeholder="Phone" value={form.phone} maxLength={16} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <p className="text-[12px] text-neutral-500">Please tell them you&apos;ve added them.</p>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => void save()}
              className="h-10 flex-1 rounded-full bg-white text-[14px] font-semibold text-black disabled:opacity-50 light:bg-neutral-900 light:text-white"
            >
              {busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : "Save"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="h-10 flex-1 rounded-full bg-white/[0.08] text-[14px] font-semibold light:bg-black/[0.06]">
              Cancel
            </button>
          </div>
        </div>
      ) : nominee ? (
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-medium">{nominee.name}</p>
            <p className="truncate text-[12.5px] text-neutral-500">
              {nominee.relationship} · {nominee.email ?? nominee.phone}
            </p>
          </div>
          <button type="button" onClick={startEdit} className="text-[14px] font-medium text-brand-500">
            Edit
          </button>
          <button type="button" disabled={busy} onClick={() => void remove()} className="text-[14px] font-medium text-red-500 disabled:opacity-50">
            Remove
          </button>
        </div>
      ) : (
        <Row icon={UserRound} tint="from-emerald-400 to-teal-600" label="Add a nominee" onClick={startEdit} />
      )}
    </Group>
  );
}
