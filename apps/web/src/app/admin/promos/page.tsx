"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Copy, ImagePlus, Loader2, Megaphone, Pencil, Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { FeatureIcon } from "@/components/home/shared";
import type { FeatureIconName } from "@/components/home/home-theme";
import { PromoCard } from "@/components/promos/promo-card";
import {
  PROMO_AUDIENCES,
  PROMO_DESIGNS,
  PROMO_ICONS,
  PROMO_PALETTES,
  PROMO_PLACEMENTS,
  type PromoDesign,
  type PromoPlacement,
  type PromoView,
} from "@/lib/promos-shared";
import { MAX_IMAGE_BYTES } from "@/lib/validation/upload";

/* ── Types ─────────────────────────────────────────────────────────────── */

type Kind = "BANNER" | "AD";
type Audience = (typeof PROMO_AUDIENCES)[number]["id"];

interface PromoRow {
  id: string;
  kind: Kind;
  name: string;
  design: PromoDesign;
  placements: PromoPlacement[];
  badge: string | null;
  title: string;
  subtitle: string | null;
  highlights: string[];
  icon: string | null;
  imageUrl: string | null;
  ctaText: string | null;
  ctaHref: string | null;
  newTab: boolean;
  bgFrom: string;
  bgTo: string;
  textColor: string;
  accent: string;
  audience: Audience;
  dismissible: boolean;
  priority: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  impressions: number;
  clicks: number;
}

type Form = Omit<PromoRow, "id" | "impressions" | "clicks" | "priority" | "highlights"> & {
  priority: string;
  highlights: string; // comma separated in the editor
};

/* ── Starting points ───────────────────────────────────────────────────── */

const BLANK_BANNER: Form = {
  kind: "BANNER",
  name: "",
  design: "gradient",
  placements: ["home_top"],
  badge: "Welcome offer",
  title: "300 credits",
  subtitle: "for each friend you invite",
  highlights: "",
  icon: "star",
  imageUrl: null,
  ctaText: "Invite",
  ctaHref: "/invite",
  newTab: false,
  ...pick(PROMO_PALETTES[1]!),
  audience: "ALL",
  dismissible: false,
  priority: "0",
  isActive: true,
  startsAt: null,
  endsAt: null,
};

const BLANK_AD: Form = {
  ...BLANK_BANNER,
  kind: "AD",
  design: "spotlight",
  placements: ["dusk_ads"],
  badge: "Sponsored",
  title: "Your ad headline",
  subtitle: "One line about the offer",
  icon: null,
  ctaText: "Learn more",
  ctaHref: "https://",
  newTab: true,
  ...pick(PROMO_PALETTES[6]!),
};

/** Ready-made banners the admin can start from. */
const TEMPLATES: { label: string; form: Partial<Form> }[] = [
  {
    label: "Welcome offer",
    form: { design: "gradient", badge: "Welcome offer", title: "300 credits", subtitle: "for each friend you invite", icon: "star", ctaText: "Invite", ctaHref: "/invite", placements: ["dusk_offers", "home_top"], audience: "NEW_USERS", ...pick(PROMO_PALETTES[1]!) },
  },
  {
    label: "Daily spin",
    form: { design: "poster", badge: null, title: "SPIN DAILY", highlights: "WIN, CREDITS", subtitle: "Up to 500 credits", icon: "gift", ctaText: "Spin now", ctaHref: "/spin", placements: ["dusk_marquee"], ...pick(PROMO_PALETTES[0]!) },
  },
  {
    label: "Announcement",
    form: { design: "strip", badge: "New", title: "Ask Xivago is here", subtitle: "find help in one question", icon: "bulb", ctaText: "Try it", ctaHref: "/", placements: ["feed_top", "home_top"], dismissible: true, ...pick(PROMO_PALETTES[6]!) },
  },
  {
    label: "Feature push",
    form: { design: "split", badge: "Get seen first", title: "Feature your post", subtitle: "Pinned on top of every list in its category", icon: "rocket", ctaText: "Feature now", ctaHref: "/featured", placements: ["home_bottom"], ...pick(PROMO_PALETTES[3]!) },
  },
  {
    label: "Glass notice",
    form: { design: "glass", badge: "Heads up", title: "Verify your phone", subtitle: "Verified profiles get 3x more replies", icon: "bell", ctaText: "Verify", ctaHref: "/settings", placements: ["profile_top"], dismissible: true, ...pick(PROMO_PALETTES[0]!) },
  },
];

const QUICK_LINKS = [
  { label: "Post", href: "/post" },
  { label: "Spin", href: "/spin" },
  { label: "Invite", href: "/invite" },
  { label: "Featured", href: "/featured" },
  { label: "Credits", href: "/credits" },
  { label: "Explore", href: "/explore" },
  { label: "Feed", href: "/forum" },
];

function pick(p: (typeof PROMO_PALETTES)[number]) {
  return { bgFrom: p.bgFrom, bgTo: p.bgTo, textColor: p.textColor, accent: p.accent };
}

/* ── Helpers ───────────────────────────────────────────────────────────── */

const INPUT =
  "w-full rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-brand-500 dark:border-neutral-700 dark:bg-neutral-900";
const BTN =
  "inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50";
const BTN_GHOST =
  "inline-flex items-center gap-1.5 rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800";

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

const toForm = (r: PromoRow): Form => ({
  ...r,
  priority: String(r.priority),
  highlights: r.highlights.join(", "),
});

const toBody = (f: Form) => ({
  ...f,
  priority: Number(f.priority) || 0,
  highlights: f.highlights
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
});

const toView = (f: Form, id = "preview"): PromoView => {
  const b = toBody(f);
  return { ...b, id, dismissible: f.dismissible, newTab: f.newTab };
};

function status(r: PromoRow): { label: string; tone: string } {
  const now = Date.now();
  if (!r.isActive) return { label: "Off", tone: "bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400" };
  if (r.endsAt && new Date(r.endsAt).getTime() <= now) return { label: "Ended", tone: "bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400" };
  if (r.startsAt && new Date(r.startsAt).getTime() > now) return { label: "Scheduled", tone: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" };
  return { label: "Live", tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" };
}

const placementLabel = (id: string) => PROMO_PLACEMENTS.find((p) => p.id === id)?.label ?? id;

/* ── Page ──────────────────────────────────────────────────────────────── */

export default function AdminPromosPage() {
  const [rows, setRows] = useState<PromoRow[] | null>(null);
  const [filter, setFilter] = useState<"all" | Kind>("all");
  const [where, setWhere] = useState<"" | PromoPlacement>("");
  const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/promos");
    if (!res.ok) {
      toast.error("Could not load banners.");
      setRows([]);
      return;
    }
    setRows(((await res.json()) as { promos: PromoRow[] }).promos);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const shown = useMemo(
    () => (rows ?? []).filter((r) => (filter === "all" || r.kind === filter) && (!where || r.placements.includes(where))),
    [rows, filter, where],
  );

  async function toggle(r: PromoRow) {
    setRows((rs) => rs?.map((x) => (x.id === r.id ? { ...x, isActive: !r.isActive } : x)) ?? rs);
    const res = await fetch(`/api/admin/promos/${r.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !r.isActive }),
    });
    if (!res.ok) {
      toast.error("Could not switch it.");
      void load();
    }
  }

  async function remove(r: PromoRow) {
    const res = await fetch(`/api/admin/promos/${r.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Could not delete it.");
      return;
    }
    toast.success(`Deleted “${r.name}”.`);
    setRows((rs) => rs?.filter((x) => x.id !== r.id) ?? rs);
  }

  if (editing) {
    return (
      <Editor
        id={editing.id}
        initial={editing.form}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          void load();
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-white">Banners & ads</h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-500">
            Banners carry offers and announcements (text, icon and a button). Ads are images with a button. Pick a design, choose
            every place it should show, who sees it and when. Several in one place turn into a swipeable row.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={BTN_GHOST} onClick={() => setEditing({ id: null, form: { ...BLANK_AD } })}>
            <ImagePlus className="h-4 w-4" /> New ad
          </button>
          <button type="button" className={BTN} onClick={() => setEditing({ id: null, form: { ...BLANK_BANNER } })}>
            <Plus className="h-4 w-4" /> New banner
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["all", "BANNER", "AD"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={cn(
              "rounded-full px-3 py-1 text-sm font-medium",
              filter === k ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900" : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300",
            )}
          >
            {k === "all" ? "All" : k === "BANNER" ? "Banners" : "Ads"}
          </button>
        ))}
        <select className={cn(INPUT, "ml-auto w-auto")} value={where} onChange={(e) => setWhere(e.target.value as PromoPlacement | "")}>
          <option value="">Every place</option>
          {PROMO_PLACEMENTS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {rows === null ? (
        <div className="flex justify-center py-16 text-neutral-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 p-10 text-center dark:border-neutral-700">
          <Megaphone className="mx-auto h-8 w-8 text-neutral-400" />
          <p className="mt-2 font-medium text-neutral-800 dark:text-neutral-200">Nothing here yet</p>
          <p className="mt-1 text-sm text-neutral-500">Places without a banner keep showing the app’s built-in content.</p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.map((r) => (
            <Row
              key={r.id}
              row={r}
              onEdit={() => setEditing({ id: r.id, form: toForm(r) })}
              onDuplicate={() => setEditing({ id: null, form: { ...toForm(r), name: `${r.name} (copy)`, isActive: false } })}
              onToggle={() => void toggle(r)}
              onDelete={() => void remove(r)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Row({
  row,
  onEdit,
  onDuplicate,
  onToggle,
  onDelete,
}: {
  row: PromoRow;
  onEdit: () => void;
  onDuplicate: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const s = status(row);
  const ctr = row.impressions ? ((row.clicks / row.impressions) * 100).toFixed(1) : "0.0";
  return (
    <div className="flex gap-4 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="w-[170px] shrink-0 overflow-hidden rounded-lg bg-[#17161B] p-2">
        <div className="pointer-events-none origin-top-left scale-[0.5]" style={{ width: "200%" }}>
          <PromoCard promo={toView(toForm(row), row.id)} preview />
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className={cn("rounded px-1.5 py-0.5 text-[11px] font-semibold", s.tone)}>{s.label}</span>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">{row.kind === "AD" ? "Ad" : "Banner"}</span>
          <span className="truncate font-semibold text-neutral-900 dark:text-white">{row.name}</span>
        </div>
        <p className="text-xs text-neutral-500">
          {PROMO_DESIGNS.find((d) => d.id === row.design)?.label ?? row.design} ·{" "}
          {PROMO_AUDIENCES.find((a) => a.id === row.audience)?.label} · priority {row.priority}
        </p>
        <div className="flex flex-wrap gap-1">
          {row.placements.map((p) => (
            <span key={p} className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
              {placementLabel(p)}
            </span>
          ))}
        </div>
        <p className="text-xs tabular-nums text-neutral-500">
          {row.impressions} views · {row.clicks} taps · {ctr}% tap rate
        </p>
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <label className="mr-1 inline-flex cursor-pointer items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
            <input type="checkbox" checked={row.isActive} onChange={onToggle} className="h-4 w-4 accent-brand-600" />
            On
          </label>
          <button type="button" className={BTN_GHOST} onClick={onEdit}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </button>
          <button type="button" className={BTN_GHOST} onClick={onDuplicate}>
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          {confirm ? (
            <>
              <button type="button" className={cn(BTN_GHOST, "border-red-300 text-red-600")} onClick={onDelete}>
                Delete for good
              </button>
              <button type="button" className={BTN_GHOST} onClick={() => setConfirm(false)}>
                Keep
              </button>
            </>
          ) : (
            <button type="button" className={cn(BTN_GHOST, "text-red-600")} onClick={() => setConfirm(true)} aria-label="Delete">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Editor ────────────────────────────────────────────────────────────── */

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <div>
        <h2 className="font-semibold text-neutral-900 dark:text-white">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-neutral-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{label}</span>
      {children}
      {error ? <span className="block text-xs text-red-600">{error}</span> : hint ? <span className="block text-xs text-neutral-500">{hint}</span> : null}
    </label>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-8 w-10 cursor-pointer rounded border border-neutral-300 bg-transparent dark:border-neutral-700" />
      <span className="min-w-0">
        <span className="block text-xs font-medium">{label}</span>
        <input value={value} onChange={(e) => onChange(e.target.value)} className="w-[84px] bg-transparent font-mono text-xs uppercase text-neutral-500 outline-none" />
      </span>
    </label>
  );
}

function Editor({ id, initial, onClose, onSaved }: { id: string | null; initial: Form; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Form>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewBg, setPreviewBg] = useState<"dark" | "light" | "dusk">("dusk");
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const view = toView(f);

  async function upload(file: File) {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast.error("Use a JPG, PNG, WEBP or GIF.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image is too large, max 10 MB.");
      return;
    }
    setUploading(true);
    try {
      const sign = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "banner", contentType: file.type, fileSizeBytes: file.size }),
      });
      const data = await sign.json();
      if (!sign.ok) {
      toast.error(data?.error?.message ?? "Could not start the upload.");
      return;
    }
      const put = await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!put.ok) {
      toast.error("Upload failed. Try again.");
      return;
    }
      set("imageUrl", data.publicUrl as string);
    } catch {
      toast.error("Upload failed. Check your connection.");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setSaving(true);
    setErrors({});
    try {
      const body = toBody({ ...f, name: f.name.trim() || f.title });
      const res = await fetch(id ? `/api/admin/promos/${id}` : "/api/admin/promos", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const fe = (data?.error?.details?.fieldErrors ?? {}) as Record<string, string[]>;
        const flat = Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0] ?? ""]));
        setErrors(flat);
        toast.error(Object.values(flat)[0] ?? data?.error?.message ?? "Could not save.");
        return;
      }
      toast.success(id ? "Saved." : f.isActive ? "Published." : "Saved as off.");
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  const needsImage = f.design === "image" || f.design === "spotlight";
  const usesIcon = !["image", "spotlight"].includes(f.design);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} className={BTN_GHOST} aria-label="Back">
            <X className="h-4 w-4" />
          </button>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-white">
            {id ? "Edit" : "New"} {f.kind === "AD" ? "ad" : "banner"}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-sm text-neutral-700 dark:text-neutral-300">
            <input type="checkbox" checked={f.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-brand-600" />
            Live when saved
          </label>
          <button type="button" className={BTN} disabled={saving || uploading} onClick={() => void save()}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-4">
          {!id && (
            <Section title="Start from" hint="Fills in the design, text and colours. Change anything after.">
              <div className="flex flex-wrap gap-2">
                {TEMPLATES.map((t) => (
                  <button key={t.label} type="button" className={BTN_GHOST} onClick={() => setF((x) => ({ ...x, ...t.form, kind: "BANNER" }))}>
                    {t.label}
                  </button>
                ))}
              </div>
            </Section>
          )}

          <Section title="Basics">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Type">
                <div className="flex gap-2">
                  {(["BANNER", "AD"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => set("kind", k)}
                      className={cn(BTN_GHOST, "flex-1 justify-center", f.kind === k && "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300")}
                    >
                      {k === "BANNER" ? "Banner" : "Ad"}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Name (only admins see it)" error={errors.name}>
                <input className={INPUT} value={f.name} placeholder={f.title || "Diwali welcome offer"} onChange={(e) => set("name", e.target.value)} />
              </Field>
            </div>
          </Section>

          <Section title="Design" hint="Each design shown with your text and colours.">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {PROMO_DESIGNS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => set("design", d.id)}
                  className={cn(
                    "overflow-hidden rounded-lg border-2 text-left transition-colors",
                    f.design === d.id ? "border-brand-500" : "border-transparent hover:border-neutral-300 dark:hover:border-neutral-700",
                  )}
                >
                  <div className="h-[120px] overflow-hidden bg-[#17161B] p-2">
                    <div className="pointer-events-none origin-top-left scale-[0.5]" style={{ width: "200%" }}>
                      <PromoCard promo={{ ...view, design: d.id, imageUrl: view.imageUrl ?? SAMPLE_IMAGE }} preview />
                    </div>
                  </div>
                  <div className="p-2">
                    <p className="text-sm font-semibold text-neutral-900 dark:text-white">{d.label}</p>
                    <p className="line-clamp-2 text-[11px] leading-snug text-neutral-500">{d.hint}</p>
                  </div>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Where it shows" hint="Tick every place. Several promos in one place become a swipeable row, highest priority first." >
            {errors.placements && <p className="text-xs text-red-600">{errors.placements}</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              {PROMO_PLACEMENTS.map((p) => {
                const on = f.placements.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={cn(
                      "flex cursor-pointer gap-2.5 rounded-lg border p-2.5",
                      on ? "border-brand-500 bg-brand-50/60 dark:bg-brand-950/40" : "border-neutral-200 dark:border-neutral-800",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => set("placements", on ? f.placements.filter((x) => x !== p.id) : [...f.placements, p.id])}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
                    />
                    <span>
                      <span className="block text-sm font-medium text-neutral-900 dark:text-white">{p.label}</span>
                      <span className="block text-xs text-neutral-500">{p.where}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </Section>

          <Section title="Text">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Small label" hint="e.g. Welcome offer, New, Sponsored" error={errors.badge}>
                <input className={INPUT} value={f.badge ?? ""} maxLength={40} onChange={(e) => set("badge", e.target.value || null)} />
              </Field>
              <Field label="Title" error={errors.title}>
                <input className={INPUT} value={f.title} maxLength={80} onChange={(e) => set("title", e.target.value)} />
              </Field>
            </div>
            <Field label="Line under the title" error={errors.subtitle}>
              <input className={INPUT} value={f.subtitle ?? ""} maxLength={160} onChange={(e) => set("subtitle", e.target.value || null)} />
            </Field>
            {f.design === "poster" && (
              <Field label="Boxed words" hint="Up to 4, separated by commas, e.g. GET, OFFERS" error={errors.highlights}>
                <input className={INPUT} value={f.highlights} onChange={(e) => set("highlights", e.target.value)} />
              </Field>
            )}
          </Section>

          {usesIcon && (
            <Section title="Icon" hint="3D icon from the app's own set. Used when there's no image.">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => set("icon", null)}
                  className={cn("grid h-12 w-12 place-items-center rounded-lg border-2 text-[11px] text-neutral-500", !f.icon ? "border-brand-500" : "border-neutral-200 dark:border-neutral-800")}
                >
                  None
                </button>
                {PROMO_ICONS.map((name) => (
                  <button
                    key={name}
                    type="button"
                    title={name}
                    onClick={() => set("icon", name)}
                    className={cn("grid h-12 w-12 place-items-center rounded-lg border-2 bg-[#17161B]", f.icon === name ? "border-brand-500" : "border-transparent")}
                  >
                    <FeatureIcon name={name as FeatureIconName} className="h-9 w-9" />
                  </button>
                ))}
              </div>
            </Section>
          )}

          <Section title="Image" hint={needsImage ? "This design needs an image. Wide (16:9) for Image ad, portrait (3:4) for Tall slide." : "Optional. Replaces the icon where the design has room."}>
            {errors.imageUrl && <p className="text-xs text-red-600">{errors.imageUrl}</p>}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="relative grid h-24 w-36 place-items-center overflow-hidden rounded-lg border-2 border-dashed border-neutral-300 bg-neutral-50 text-neutral-400 dark:border-neutral-700 dark:bg-neutral-800"
              >
                {f.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- uploaded R2 image preview
                  <img src={f.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <ImagePlus className="h-6 w-6" />
                )}
                {uploading && (
                  <span className="absolute inset-0 grid place-items-center bg-black/40">
                    <Loader2 className="h-5 w-5 animate-spin text-white" />
                  </span>
                )}
              </button>
              <div className="min-w-0 flex-1 space-y-2">
                <input className={INPUT} placeholder="…or paste an image link (https://)" value={f.imageUrl ?? ""} onChange={(e) => set("imageUrl", e.target.value || null)} />
                {f.imageUrl && (
                  <button type="button" className={cn(BTN_GHOST, "text-red-600")} onClick={() => set("imageUrl", null)}>
                    Remove image
                  </button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void upload(file);
                  e.target.value = "";
                }}
              />
            </div>
          </Section>

          <Section title="Button" hint="Leave the text empty for no button; the whole card still opens the link.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Button text" error={errors.ctaText}>
                <input className={INPUT} value={f.ctaText ?? ""} maxLength={24} placeholder="Claim now" onChange={(e) => set("ctaText", e.target.value || null)} />
              </Field>
              <Field label="Opens" hint="An app page like /spin, or a full https:// link" error={errors.ctaHref}>
                <input className={INPUT} value={f.ctaHref ?? ""} placeholder="/invite" onChange={(e) => set("ctaHref", e.target.value || null)} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_LINKS.map((q) => (
                <button key={q.href} type="button" onClick={() => set("ctaHref", q.href)} className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300">
                  {q.label}
                </button>
              ))}
              <label className="ml-auto inline-flex items-center gap-1.5 text-sm text-neutral-700 dark:text-neutral-300">
                <input type="checkbox" checked={f.newTab} onChange={(e) => set("newTab", e.target.checked)} className="h-4 w-4 accent-brand-600" />
                Open in a new tab
              </label>
            </div>
          </Section>

          <Section title="Colours">
            <div className="flex flex-wrap gap-2">
              {PROMO_PALETTES.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setF((x) => ({ ...x, ...pick(p) }))}
                  className="flex items-center gap-1.5 rounded-full border border-neutral-200 py-1 pl-1 pr-2.5 text-xs text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
                >
                  <span className="h-5 w-5 rounded-full" style={{ background: `linear-gradient(135deg, ${p.bgFrom}, ${p.bgTo})` }} />
                  {p.name}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ColorField label="Background top" value={f.bgFrom} onChange={(v) => set("bgFrom", v)} />
              <ColorField label="Background bottom" value={f.bgTo} onChange={(v) => set("bgTo", v)} />
              <ColorField label="Text" value={f.textColor} onChange={(v) => set("textColor", v)} />
              <ColorField label="Button" value={f.accent} onChange={(v) => set("accent", v)} />
            </div>
            {(errors.bgFrom || errors.bgTo || errors.textColor || errors.accent) && (
              <p className="text-xs text-red-600">{errors.bgFrom || errors.bgTo || errors.textColor || errors.accent}</p>
            )}
          </Section>

          <Section title="Who and when">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Shown to">
                <select className={INPUT} value={f.audience} onChange={(e) => set("audience", e.target.value as Audience)}>
                  {PROMO_AUDIENCES.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Priority" hint="Higher shows first where several share a place (−100 to 100)" error={errors.priority}>
                <input className={INPUT} type="number" min={-100} max={100} value={f.priority} onChange={(e) => set("priority", e.target.value)} />
              </Field>
              <Field label="Starts" hint="Empty: right away" error={errors.startsAt}>
                <input className={INPUT} type="datetime-local" value={toLocalInput(f.startsAt)} onChange={(e) => set("startsAt", fromLocalInput(e.target.value))} />
              </Field>
              <Field label="Ends" hint="Empty: until you switch it off" error={errors.endsAt}>
                <input className={INPUT} type="datetime-local" value={toLocalInput(f.endsAt)} onChange={(e) => set("endsAt", fromLocalInput(e.target.value))} />
              </Field>
            </div>
            <label className="inline-flex items-center gap-1.5 text-sm text-neutral-700 dark:text-neutral-300">
              <input type="checkbox" checked={f.dismissible} onChange={(e) => set("dismissible", e.target.checked)} className="h-4 w-4 accent-brand-600" />
              People can close it (a small ×; it stays hidden on that device)
            </label>
          </Section>
        </div>

        {/* Live preview */}
        <div className="lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900 dark:text-white">Preview</span>
              <div className="flex gap-1">
                {(["dusk", "dark", "light"] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setPreviewBg(b)}
                    className={cn("rounded px-2 py-0.5 text-xs capitalize", previewBg === b ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900" : "text-neutral-500")}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
            <div
              className="mx-auto w-[375px] max-w-full overflow-hidden rounded-[28px] py-5"
              style={{
                background:
                  previewBg === "dusk"
                    ? "linear-gradient(180deg, #3B1D96 0%, #4B27B8 40%, #17161B 100%)"
                    : previewBg === "dark"
                      ? "#000"
                      : "#F5F5F5",
              }}
            >
              <div className={cn("px-4", f.design === "spotlight" && "flex justify-center")}>
                <PromoCard promo={view} preview className={f.design === "spotlight" ? "w-[236px]" : undefined} onDismiss={() => {}} />
              </div>
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              Shows in: {f.placements.length ? f.placements.map(placementLabel).join(", ") : "nowhere yet"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Stand-in photo for design thumbnails before an image is uploaded. */
const SAMPLE_IMAGE = "/cities/mumbai.jpg";
