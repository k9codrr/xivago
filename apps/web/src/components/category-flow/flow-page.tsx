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

export const tagHref = (tag: string) => `/categories?tag=${encodeURIComponent(tag)}`;
export const industryHref = (industry: string) => `/categories?industry=${encodeURIComponent(industry)}`;
