"use client";

import { ensurePurposeConsent } from "@/components/purpose-consent";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, Loader2, Pencil, Trash2 } from "lucide-react";
import { CreditPaymentDrawer, type PaymentInvoice } from "@/components/credit-payment-drawer";
import type { DraftPatch, DraftView } from "@/lib/concierge/schemas";
import type { CreditAuth } from "@/lib/validation/tpin";
import type { ChatLocation } from "@/components/concierge/use-concierge-chat";
import { cn } from "@/lib/utils";
import { isPriceUnit, PRICE_UNIT_INFO, priceUnitSuffix } from "@/lib/price-units";

/**
 * The draft the assistant wrote. Nothing here is posted until the user taps
 * "Confirm & post" and then enters their T-PIN; the assistant can't do either.
 */

type LocationChoice = "online" | "my_location" | "place" | "all_india";

interface EditState {
  headline: string;
  details: string;
  budget: string;
  priceUnit: string;
  location: LocationChoice | "";
  place: string;
  connectWithinDays: string;
  maxSlots: string;
}


const inputClass =
  "mt-1 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-[15px] text-white placeholder:text-neutral-500 focus-visible:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/40 light:border-black/15 light:bg-neutral-50 light:text-neutral-900";
const labelClass = "block text-sm font-medium text-neutral-200 light:text-neutral-800";
const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-50";

function toEditState(d: DraftView): EditState {
  const f = d.fields;
  return {
    headline: f.headline ?? "",
    details: f.details ?? "",
    budget: f.budget ? String(f.budget) : "",
    priceUnit: f.priceUnit ?? "",
    location: f.locationKind ?? "",
    place: f.locationKind === "place" ? (f.locationName ?? "") : "",
    connectWithinDays: f.connectWithinDays ? String(f.connectWithinDays) : "",
    maxSlots: f.maxSlots ? String(f.maxSlots) : "",
  };
}

/** Only what changed goes to the server; it re-validates everything. */
function toPatch(before: EditState, after: EditState): DraftPatch | string {
  const patch: DraftPatch = {};
  if (after.headline !== before.headline) {
    if (!after.headline.trim()) return "Add a headline.";
    patch.headline = after.headline.trim();
  }
  if (after.details !== before.details) patch.details = after.details.trim();
  if (after.budget !== before.budget) {
    const n = Number(after.budget);
    if (!Number.isInteger(n) || n <= 0) return "Budget must be a whole number of rupees.";
    patch.budget = n;
  }
  if (after.priceUnit && after.priceUnit !== before.priceUnit) patch.priceUnit = after.priceUnit as DraftPatch["priceUnit"];
  if (after.location !== before.location || (after.location === "place" && after.place !== before.place)) {
    if (after.location === "place") {
      if (!after.place.trim()) return "Type a place, or pick another option.";
      patch.location = { kind: "place", place: after.place.trim() };
    } else if (after.location) {
      patch.location = { kind: after.location };
    }
  }
  if (after.connectWithinDays !== before.connectWithinDays && after.connectWithinDays) patch.connectWithinDays = Number(after.connectWithinDays);
  if (after.maxSlots !== before.maxSlots && after.maxSlots) {
    const n = Number(after.maxSlots);
    if (!Number.isInteger(n) || n < 3 || n > 100) return "Response spots must be between 3 and 100.";
    patch.maxSlots = n;
  }
  return patch;
}

async function apiError(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return body?.error?.message ?? fallback;
}

export function DraftCard({
  draft,
  location,
  onChange,
}: {
  draft: DraftView;
  location: ChatLocation | null;
  onChange: (draft: DraftView) => void;
}) {
  const formId = useId();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditState>(() => toEditState(draft));
  const [busy, setBusy] = useState<"save" | "confirm" | "discard" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [payment, setPayment] = useState<{ token: string; credits: number } | null>(null);

  // A reopened chat holds the draft as it was then; it may since have been edited, posted or discarded.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/concierge/drafts/${encodeURIComponent(draft.draftId)}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ draft: DraftView }>) : null))
      .then((data) => {
        if (!cancelled && data && JSON.stringify(data.draft) !== JSON.stringify(draft)) onChange(data.draft);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per card
  }, [draft.draftId]);

  const isOffer = draft.postType === "offer";
  const kind = isOffer ? "offer" : "request";
  const issues = [...draft.missing, ...draft.invalid];

  if (draft.status === "PUBLISHED") {
    return (
      <section className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4" aria-label={`Posted ${kind}`}>
        <p className="flex items-center gap-2 font-semibold text-emerald-200">
          <CheckCircle2 className="size-5" aria-hidden /> Your {kind} is live
        </p>
        <p className="mt-1 line-clamp-2 text-sm text-neutral-200 light:text-neutral-800">{draft.summary}</p>
        {draft.demandId && (
          <Link href={`/demands/${draft.demandId}`} className={cn(buttonBase, "mt-3 w-full bg-white text-black hover:bg-neutral-200 light:bg-neutral-900 light:text-white")}>
            View your post
          </Link>
        )}
      </section>
    );
  }

  if (draft.status === "DISCARDED") {
    return (
      <section className="rounded-2xl border border-white/10 bg-neutral-900/60 p-4 text-sm text-neutral-300 light:border-black/10 light:bg-white/60 light:text-neutral-700" aria-label="Discarded draft">
        Draft discarded. Nothing was posted.
      </section>
    );
  }

  const save = async () => {
    const before = toEditState(draft);
    const patch = toPatch(before, form);
    if (typeof patch === "string") {
      setFormError(patch);
      return;
    }
    if (Object.keys(patch).length === 0) {
      setEditing(false);
      return;
    }
    setBusy("save");
    setFormError(null);
    try {
      const res = await fetch(`/api/concierge/drafts/${draft.draftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fields: patch,
          ...(patch.location?.kind === "my_location" && location ? { location: { lat: location.lat, lng: location.lng, label: location.label?.slice(0, 120) } } : {}),
        }),
      });
      if (!res.ok) {
        setFormError(await apiError(res, "Couldn't save your changes."));
        return;
      }
      const { draft: next } = (await res.json()) as { draft: DraftView };
      onChange(next);
      setForm(toEditState(next));
      setEditing(false);
    } catch {
      setFormError("Couldn't save. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const confirm = async () => {
    // Same one-time consents as the normal post flow (DPDP s.6, Terms s.6.4).
    const agreed = await ensurePurposeConsent(isOffer ? "PROVIDER_DECLARATION" : "REQUEST_SHARING", {
      source: isOffer ? "POST_OFFER" : "POST_REQUEST",
    });
    if (!agreed) return;
    setBusy("confirm");
    try {
      const res = await fetch(`/api/concierge/drafts/${draft.draftId}/confirm`, { method: "POST" });
      if (!res.ok) {
        toast.error(await apiError(res, "This draft isn't ready yet."));
        return;
      }
      const data = (await res.json()) as { token: string; credits: number };
      setPayment({ token: data.token, credits: data.credits });
    } catch {
      toast.error("Couldn't reach xivago. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const discard = async () => {
    setBusy("discard");
    try {
      const res = await fetch(`/api/concierge/drafts/${draft.draftId}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error(await apiError(res, "Couldn't discard the draft."));
        return;
      }
      onChange({ ...draft, status: "DISCARDED" });
    } catch {
      toast.error("Couldn't reach xivago. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const publish = (auth: CreditAuth) =>
    fetch(`/api/concierge/drafts/${draft.draftId}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: payment?.token ?? "", auth }),
    });

  const set = <K extends keyof EditState>(key: K) => (value: EditState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const headlineId = `${formId}-headline`;

  return (
    <section className="rounded-2xl border border-brand-500/40 bg-neutral-900 p-4 light:bg-white" aria-label={`Draft ${kind}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-brand-300">Draft {kind} · not posted yet</p>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setForm(toEditState(draft));
              setFormError(null);
              setEditing(true);
            }}
            className={cn(buttonBase, "-mr-2 px-3 text-neutral-200 hover:bg-white/10 light:text-neutral-800 light:hover:bg-black/[0.06]")}
          >
            <Pencil className="size-4" aria-hidden /> Edit
          </button>
        )}
      </div>

      {editing ? (
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div>
            <label htmlFor={headlineId} className={labelClass}>
              Headline
            </label>
            <input id={headlineId} className={inputClass} maxLength={60} value={form.headline} onChange={(e) => set("headline")(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`${formId}-details`} className={labelClass}>
              Details
            </label>
            <textarea
              id={`${formId}-details`}
              className={cn(inputClass, "min-h-24 resize-y")}
              maxLength={440}
              value={form.details}
              onChange={(e) => set("details")(e.target.value)}
            />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label htmlFor={`${formId}-budget`} className={labelClass}>
                {isOffer ? "Price (₹)" : "Budget (₹)"}
              </label>
              <input
                id={`${formId}-budget`}
                className={inputClass}
                inputMode="numeric"
                pattern="[0-9]*"
                value={form.budget}
                onChange={(e) => set("budget")(e.target.value.replace(/[^0-9]/g, ""))}
              />
            </div>
            {isOffer && draft.allowedPriceUnits.length > 0 && (
              <div className="flex-1">
                <label htmlFor={`${formId}-unit`} className={labelClass}>
                  Charged
                </label>
                <select id={`${formId}-unit`} className={inputClass} value={form.priceUnit} onChange={(e) => set("priceUnit")(e.target.value)}>
                  <option value="">Choose…</option>
                  {draft.allowedPriceUnits.map((u) => (
                    <option key={u} value={u}>
                      {isPriceUnit(u) ? PRICE_UNIT_INFO[u].label : u}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <fieldset>
            <legend className={labelClass}>{isOffer ? "Where you offer it" : "Where the work is"}</legend>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {(
                [
                  ["online", "Online"],
                  ["my_location", "Near me"],
                  ["place", "A place"],
                  ...(isOffer ? [["all_india", "All India"] as const] : []),
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm",
                    form.location === value ? "border-brand-400 bg-brand-500/15 text-white" : "border-white/15 text-neutral-200 light:border-black/15 light:text-neutral-800",
                    value === "my_location" && !location && "opacity-50",
                  )}
                >
                  <input
                    type="radio"
                    name={`${formId}-loc`}
                    value={value}
                    checked={form.location === value}
                    disabled={value === "my_location" && !location}
                    onChange={() => set("location")(value)}
                    className="accent-brand-500"
                  />
                  {label}
                </label>
              ))}
            </div>
            {form.location === "place" && (
              <input
                aria-label="Place"
                placeholder="Area or city, e.g. Sector 62, Noida"
                className={cn(inputClass, "mt-2")}
                maxLength={80}
                value={form.place}
                onChange={(e) => set("place")(e.target.value)}
              />
            )}
          </fieldset>
          {!isOffer && (
            <div className="flex gap-3">
              <div className="flex-1">
                <label htmlFor={`${formId}-days`} className={labelClass}>
                  Responses within
                </label>
                <select id={`${formId}-days`} className={inputClass} value={form.connectWithinDays} onChange={(e) => set("connectWithinDays")(e.target.value)}>
                  <option value="">Choose…</option>
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {d === 1 ? "1 day" : `${d} days`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-1">
                <label htmlFor={`${formId}-slots`} className={labelClass}>
                  Response spots
                </label>
                <input
                  id={`${formId}-slots`}
                  className={inputClass}
                  inputMode="numeric"
                  placeholder="3"
                  value={form.maxSlots}
                  onChange={(e) => set("maxSlots")(e.target.value.replace(/[^0-9]/g, ""))}
                />
              </div>
            </div>
          )}
          <p className="text-xs text-neutral-400 light:text-neutral-500">To change the category, ask the assistant.</p>
          {formError && (
            <p role="alert" className="flex items-start gap-1.5 text-sm text-red-300">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditing(false)} className={cn(buttonBase, "flex-1 border border-white/15 text-white hover:bg-white/5 light:border-black/15 light:text-neutral-900 light:hover:bg-black/[0.03]")}>
              Cancel
            </button>
            <button type="submit" disabled={busy !== null} className={cn(buttonBase, "flex-1 bg-white text-black hover:bg-neutral-200 light:bg-neutral-900 light:text-white")}>
              {busy === "save" && <Loader2 className="size-4 animate-spin" aria-hidden />} Save changes
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="mt-2 text-[15px] leading-snug text-white light:text-neutral-900">{draft.summary || "No description yet."}</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
            <div>
              <dt className="text-neutral-400 light:text-neutral-500">{isOffer ? "Price" : "Budget"}</dt>
              <dd className="text-white light:text-neutral-900">
                {draft.fields.budget ? `₹${draft.fields.budget.toLocaleString("en-IN")}` : "—"}
                {isOffer && priceUnitSuffix(draft.fields.priceUnit) ? ` ${priceUnitSuffix(draft.fields.priceUnit)}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-400 light:text-neutral-500">Category</dt>
              <dd className="text-white light:text-neutral-900">{draft.categoryLabel ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-neutral-400 light:text-neutral-500">Where</dt>
              <dd className="text-white light:text-neutral-900">{draft.locationLabel ?? "—"}</dd>
            </div>
            {!isOffer && (
              <div>
                <dt className="text-neutral-400 light:text-neutral-500">Responses within</dt>
                <dd className="text-white light:text-neutral-900">{draft.fields.connectWithinDays ? `${draft.fields.connectWithinDays} days` : "—"}</dd>
              </div>
            )}
            {!isOffer && draft.completionLabel && (
              <div>
                <dt className="text-neutral-400 light:text-neutral-500">Done by</dt>
                <dd className="text-white light:text-neutral-900">{draft.completionLabel}</dd>
              </div>
            )}
          </dl>

          {issues.length > 0 && (
            <div className="mt-3 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-100">
              <p className="font-semibold">Still needed before posting</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {issues.map((i) => (
                  <li key={`${i.field}-${i.message}`}>{i.message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={confirm}
              disabled={!draft.ready || busy !== null}
              className={cn(buttonBase, "w-full bg-brand-600 text-white hover:bg-brand-500")}
            >
              {busy === "confirm" && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Confirm &amp; post · {draft.creditCost} credits
            </button>
            <button type="button" onClick={discard} disabled={busy !== null} className={cn(buttonBase, "w-full text-neutral-300 hover:bg-white/5 light:text-neutral-700 light:hover:bg-black/[0.03]")}>
              {busy === "discard" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />} Discard draft
            </button>
          </div>
        </>
      )}

      <CreditPaymentDrawer<{ invoice: PaymentInvoice | null; demandId: string }>
        open={payment !== null}
        onClose={() => setPayment(null)}
        title={draft.summary}
        items={[{ label: `Posting fee (${kind})`, credits: payment?.credits ?? draft.creditCost }]}
        request={publish}
        onDone={(data) => {
          setPayment(null);
          onChange({ ...draft, status: "PUBLISHED", demandId: data.demandId });
        }}
      />
    </section>
  );
}
