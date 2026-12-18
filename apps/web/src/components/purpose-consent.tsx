"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CONSENT_PURPOSES, type ConsentPurpose } from "@/lib/consent-purposes";
import type { CheckboxEvent } from "@/lib/consent-client";

/**
 * Purpose-specific consent prompts (DPDP Act s.6). Call
 * `ensurePurposeConsent("REQUEST_SHARING")` before the action that needs it:
 * it resolves true at once if the user already agreed to the current notice,
 * otherwise it shows a sheet with the notice and an unticked checkbox, records
 * the answer, and resolves true only if they ticked it and continued.
 * <PurposeConsentHost /> (mounted once in the root layout) draws the sheet.
 */

type Consents = Partial<Record<ConsentPurpose, boolean>>;

interface Pending {
  purpose: ConsentPurpose;
  source: string;
  demandId?: string;
  /** Extra line shown above the checkbox, e.g. the unlock price. */
  lead?: string;
  resolve: (ok: boolean) => void;
}

let cache: Consents | null = null;
let cacheLoad: Promise<Consents> | null = null;
let current: Pending | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

async function loadConsents(): Promise<Consents> {
  if (cache) return cache;
  if (!cacheLoad) {
    cacheLoad = fetch("/api/consent/purposes")
      .then((r) => (r.ok ? r.json() : { consents: {} }))
      .then((d: { consents?: Consents }) => {
        cache = d.consents ?? {};
        return cache;
      })
      .catch(() => ({}))
      .finally(() => {
        cacheLoad = null;
      });
  }
  return cacheLoad;
}

/** Forget the cached answers (e.g. after changing them in Settings). */
export function setCachedConsents(next: Consents) {
  cache = { ...(cache ?? {}), ...next };
}

export async function getPurposeConsents(): Promise<Consents> {
  return loadConsents();
}

export async function savePurposeConsent(input: {
  purpose: ConsentPurpose;
  granted: boolean;
  source: string;
  checkboxEvents?: CheckboxEvent[];
  demandId?: string;
}): Promise<boolean> {
  const res = await fetch("/api/consent/purposes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).catch(() => null);
  if (!res?.ok) return false;
  const data = (await res.json().catch(() => null)) as { consents?: Consents } | null;
  if (data?.consents) cache = data.consents;
  return true;
}

/**
 * Resolves true when the user has (or now gives) this consent. Per-action
 * purposes (UNLOCK_OBLIGATIONS) are asked every time.
 */
export async function ensurePurposeConsent(
  purpose: ConsentPurpose,
  opts: { source: string; demandId?: string; lead?: string } = { source: "APP" },
): Promise<boolean> {
  if (purpose !== "UNLOCK_OBLIGATIONS") {
    const consents = await loadConsents();
    if (consents[purpose]) return true;
  }
  if (current) current.resolve(false);
  return new Promise<boolean>((resolve) => {
    current = { purpose, source: opts.source, demandId: opts.demandId, lead: opts.lead, resolve };
    emit();
  });
}

export function PurposeConsentHost() {
  const [, force] = useState(0);
  const [ticked, setTicked] = useState(false);
  const [events, setEvents] = useState<CheckboxEvent[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const l = () => {
      setTicked(false);
      setEvents([]);
      force((n) => n + 1);
    };
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  const pending = current;
  if (!pending) return null;
  const copy = CONSENT_PURPOSES[pending.purpose];

  function close(ok: boolean) {
    const p = current;
    current = null;
    p?.resolve(ok);
    force((n) => n + 1);
  }

  async function accept() {
    if (!pending || !ticked) return;
    setSaving(true);
    const ok = await savePurposeConsent({
      purpose: pending.purpose,
      granted: true,
      source: pending.source,
      checkboxEvents: events,
      demandId: pending.demandId,
    });
    setSaving(false);
    if (!ok) {
      toast.error("Could not save. Please try again.");
      return;
    }
    close(true);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="purpose-consent-title"
      className="fixed inset-0 z-[110] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
      onClick={() => close(false)}
    >
      <div
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-neutral-950 px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-6 text-white ring-1 ring-white/10 sm:rounded-3xl light:bg-neutral-50 light:text-neutral-900 light:ring-black/10"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="purpose-consent-title" className="text-lg font-semibold">
          {copy.title}
        </h2>
        {pending.lead && <p className="mt-2 text-sm font-medium text-white/80 light:text-black/80">{pending.lead}</p>}
        <p className="mt-2 text-sm leading-relaxed text-white/60 light:text-black/60">{copy.notice}</p>

        <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-left text-[13px] leading-snug text-white/80 light:text-black/80">
          <input
            type="checkbox"
            checked={ticked}
            onChange={(e) => {
              setTicked(e.target.checked);
              setEvents((prev) =>
                [...prev, { action: e.target.checked ? "checked" : "unchecked", at: new Date().toISOString() } as CheckboxEvent].slice(-50),
              );
            }}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-emerald-500"
          />
          <span>{copy.checkbox}</span>
        </label>

        <p className="mt-3 text-[12px] text-white/45 light:text-black/45">
          Read more in our{" "}
          <Link href="/legal/privacy" target="_blank" className="underline underline-offset-2">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/legal/terms" target="_blank" className="underline underline-offset-2">
            Terms of Use
          </Link>
          .
        </p>

        <button
          type="button"
          onClick={accept}
          disabled={!ticked || saving}
          className="mt-5 h-12 w-full rounded-full bg-white text-[15px] font-semibold text-black transition active:scale-[0.98] disabled:opacity-40 light:bg-neutral-900 light:text-white"
        >
          {saving ? "Saving…" : "Agree and continue"}
        </button>
        <button
          type="button"
          onClick={() => close(false)}
          className="mt-3 w-full text-center text-sm text-white/50 hover:text-white/80 light:text-black/50 light:hover:text-black/80"
        >
          Not now
        </button>
      </div>
    </div>
  );
}

/**
 * The confirmation every provider ticks before taking a response spot on a
 * Request (Terms of Use s.9, Credits Terms s.4.3). Logged per spot, with the
 * demand id. Offers carry no requester data, so they skip it.
 */
export function confirmSpotTerms(demandId: string, isOffer = false): Promise<boolean> {
  if (isOffer) return Promise.resolve(true);
  return ensurePurposeConsent("UNLOCK_OBLIGATIONS", { source: "SPOT", demandId });
}
