import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Shared dark shell for the /niche category flow pages (matches the niche page). */
export function FlowPage({
  backHref,
  crumbs,
  title,
  subtitle,
  children,
}: {
  backHref: string;
  crumbs: { label: string; href: string }[];
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main
      className="relative min-h-dvh bg-black pb-24 text-white antialiased light:bg-neutral-50 light:text-neutral-900"
    >
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[360px] overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgb(99_102_241/0.18),transparent_70%)]" />
      </div>

      <header className="relative px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <Link
          href={backHref}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.08] backdrop-blur-2xl light:border-black/[0.14] light:bg-black/5"
          aria-label="Back"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        {crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mt-5 flex flex-wrap items-center gap-1 text-[13px] text-[#EBEBF5]/60 light:text-[#3C3C43]/60">
            {crumbs.map((c, i) => (
              <span key={c.href} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="h-3 w-3" />}
                <Link href={c.href} className="hover:text-white light:hover:text-neutral-900">
                  {c.label}
                </Link>
              </span>
            ))}
          </nav>
        )}
        <h1 className="mt-2 text-[30px] font-bold leading-[1.1] tracking-[-0.025em]">{title}</h1>
        {subtitle && <div className="mt-1 text-[15px] text-[#EBEBF5]/60 light:text-[#3C3C43]/60">{subtitle}</div>}
      </header>

      {children}
    </main>
  );
}

/** Tappable card used for sub category / provider / problem lists. */
export function FlowCard({ href, id, children }: { href: string; id?: string; children: ReactNode }) {
  return (
    <Link
      id={id}
      href={href}
      className="block scroll-mt-6 rounded-[20px] border border-white/[0.06] bg-[#1C1C1E] p-4 transition-colors hover:bg-[#2C2C2E] target:border-brand-500 light:border-black/[0.06] light:bg-white light:hover:bg-neutral-100"
    >
      {children}
    </Link>
  );
}

/** One grouped list of choices (topics, expert types), iOS settings style. */
export function FlowList({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[22px] bg-[#1C1C1E] ring-1 ring-inset ring-white/[0.06] light:divide-black/[0.06] light:bg-white light:ring-black/[0.06]">
      {children}
    </div>
  );
}

/**
 * A row in a FlowList: a tinted initial, the name, one line of description and
 * a few real examples ("e.g. …") so people can tell the options apart at a glance.
 */
export function FlowRow({
  href,
  title,
  description,
  examples,
  more = 0,
  tint,
}: {
  href: string;
  title: string;
  description?: string;
  examples: string[];
  more?: number;
  tint: string;
}) {
  return (
    <Link href={href} className="flex items-center gap-3.5 px-4 py-3.5 transition-colors active:bg-white/[0.04] light:active:bg-black/[0.03]">
      <span
        aria-hidden
        className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] text-[16px] font-bold"
        style={{ backgroundColor: `color-mix(in srgb, ${tint} 22%, transparent)`, color: tint }}
      >
        {title.charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold leading-5">{title}</span>
        {description && (
          <span className="mt-0.5 block line-clamp-1 text-[13px] leading-[18px] text-white/55 light:text-neutral-500">{description}</span>
        )}
        {examples.length > 0 && (
          <span className="mt-1.5 flex flex-wrap gap-1">
            {examples.map((e) => (
              <span
                key={e}
                className="max-w-full truncate rounded-full bg-white/[0.06] px-2 py-0.5 text-[11.5px] text-white/70 light:bg-black/[0.04] light:text-neutral-600"
              >
                {e}
              </span>
            ))}
            {more > 0 && <span className="px-1 py-0.5 text-[11.5px] text-white/45 light:text-neutral-400">+{more} more</span>}
          </span>
        )}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-white/35 light:text-neutral-400" />
    </Link>
  );
}

export const tagHref = (tag: string) => `/categories?tag=${encodeURIComponent(tag)}`;
export const industryHref = (industry: string) => `/categories?industry=${encodeURIComponent(industry)}`;
