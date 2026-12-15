"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePostModal } from "@/components/post-modal-provider";
import { FeatureIcon } from "@/components/home/shared";
import type { FeatureIconName } from "@/components/home/home-theme";
import { duskPoster } from "@/components/home/dusk-fonts";
import type { PromoView } from "@/lib/promos-shared";

/*
 * One admin banner or ad, drawn in its design (lib/promos-shared.ts
 * PROMO_DESIGNS). Colours come from the promo itself, so the same card reads
 * the same on every page and theme. `preview` (the admin editor) turns the
 * links and tracking off.
 */

export function trackPromo(id: string, event: "impression" | "click") {
  if (typeof window === "undefined") return;
  if (event === "impression") {
    const key = `promo-seen:${id}`;
    try {
      if (sessionStorage.getItem(key)) return; // once per visit
      sessionStorage.setItem(key, "1");
    } catch {}
  }
  void fetch(`/api/promos/${id}/track`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => {});
}

/** Button or whole-card link: in-app pages via next/link, others in the browser. `/post` opens the composer. */
function PromoLink({
  promo,
  preview,
  className,
  style,
  children,
}: {
  promo: PromoView;
  preview?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const postModal = usePostModal();
  const href = promo.ctaHref;
  if (!href || preview) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }
  const onClick = (e: React.MouseEvent) => {
    trackPromo(promo.id, "click");
    if (href === "/post") {
      e.preventDefault();
      postModal.openPostModal();
    }
  };
  if (href.startsWith("/") && !promo.newTab) {
    return (
      <Link href={href} onClick={onClick} className={className} style={style}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      onClick={onClick}
      target={promo.newTab || !href.startsWith("/") ? "_blank" : undefined}
      rel="noopener noreferrer sponsored"
      className={className}
      style={style}
    >
      {children}
    </a>
  );
}

function Cta({ promo, dark = false, className }: { promo: PromoView; dark?: boolean; className?: string }) {
  if (!promo.ctaText) return null;
  return (
    <span
      className={cn(
        "inline-flex h-8 w-fit shrink-0 items-center gap-1 rounded-full px-4 text-[13px] font-semibold shadow-[0_6px_16px_-6px_rgb(0_0_0/0.6)]",
        className,
      )}
      style={{ backgroundColor: promo.accent, color: readableOn(promo.accent, dark) }}
    >
      {promo.ctaText}
      <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.5} />
    </span>
  );
}

/** Black or white text, whichever reads on this button colour. */
function readableOn(hex: string, preferDark = false): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (preferDark) return lum > 0.35 ? "#17161B" : "#FFFFFF";
  return lum > 0.6 ? "#17161B" : "#FFFFFF";
}

function Icon({ promo, className }: { promo: PromoView; className?: string }) {
  if (!promo.icon) return null;
  return <FeatureIcon name={promo.icon as FeatureIconName} className={className} />;
}

function Badge({ promo, className }: { promo: PromoView; className?: string }) {
  if (!promo.badge) return null;
  return (
    <span className={cn("w-fit rounded-full bg-black/25 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md", className)}>
      {promo.badge}
    </span>
  );
}

function Img({ src, className }: { src: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded R2 images, any size
  return <img src={src} alt="" loading="lazy" decoding="async" draggable={false} className={className} />;
}

export function PromoCard({
  promo,
  preview,
  onDismiss,
  className,
}: {
  promo: PromoView;
  preview?: boolean;
  onDismiss?: () => void;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);

  // A view counts once half the card has been on screen.
  React.useEffect(() => {
    if (preview || !ref.current) return;
    const el = ref.current;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          trackPromo(promo.id, "impression");
          io.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [promo.id, preview]);

  const bg = { background: `linear-gradient(135deg, ${promo.bgFrom}, ${promo.bgTo})`, color: promo.textColor };
  const dismiss = promo.dismissible && onDismiss && (
    <button
      type="button"
      aria-label="Hide this"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onDismiss();
      }}
      className="absolute right-2 top-2 z-10 grid h-7 w-7 place-items-center rounded-full bg-black/35 text-white backdrop-blur-md"
    >
      <X className="h-3.5 w-3.5" strokeWidth={2.5} />
    </button>
  );

  let body: React.ReactNode;
  switch (promo.design) {
    case "poster":
      body = (
        <PromoLink
          promo={promo}
          preview={preview}
          className={cn(duskPoster.variable, "press relative flex flex-col items-center overflow-hidden rounded-[22px] px-5 py-6 text-center")}
          style={bg}
        >
          {promo.imageUrl && <Img src={promo.imageUrl} className="absolute inset-0 h-full w-full object-cover opacity-35" />}
          <Badge promo={promo} className="relative mb-3" />
          <p className="relative text-[52px] leading-[0.95] tracking-[0.01em] [font-family:var(--font-dusk-poster)] [text-shadow:0_3px_0_rgb(0_0_0/0.25),0_6px_18px_rgb(0_0_0/0.35)]">
            {promo.title}
          </p>
          {promo.highlights.length > 0 && (
            <p className="relative mt-1.5 flex flex-wrap justify-center gap-1.5">
              {promo.highlights.map((w, i) => (
                <span
                  key={`${w}-${i}`}
                  className="rounded-[10px] border-2 px-2.5 pb-0.5 pt-1 text-[24px] leading-[1] [font-family:var(--font-dusk-poster)]"
                  style={{ borderColor: promo.textColor, backgroundColor: promo.bgTo }}
                >
                  {w}
                </span>
              ))}
            </p>
          )}
          {promo.subtitle && <p className="relative mt-3 text-[13px] font-semibold uppercase tracking-[0.02em] opacity-90">{promo.subtitle}</p>}
          <Cta promo={promo} dark className="relative mt-3" />
        </PromoLink>
      );
      break;

    case "image":
      body = (
        <PromoLink
          promo={promo}
          preview={preview}
          className="press relative flex aspect-[16/9] w-full flex-col justify-end overflow-hidden rounded-[20px]"
          style={{ backgroundColor: promo.bgTo, color: promo.textColor }}
        >
          {promo.imageUrl && <Img src={promo.imageUrl} className="absolute inset-0 h-full w-full object-cover" />}
          <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <Badge promo={promo} className="absolute left-3 top-3" />
          <span className="relative flex items-end justify-between gap-3 p-4">
            <span className="min-w-0">
              <span className="block text-[20px] font-bold leading-6 tracking-[-0.01em]">{promo.title}</span>
              {promo.subtitle && <span className="mt-1 line-clamp-2 block text-[13px] leading-[18px] opacity-85">{promo.subtitle}</span>}
            </span>
            <Cta promo={promo} />
          </span>
        </PromoLink>
      );
      break;

    case "split":
      body = (
        <PromoLink
          promo={promo}
          preview={preview}
          className="press relative flex min-h-[132px] items-stretch overflow-hidden rounded-[20px] ring-1 ring-inset ring-white/10"
          style={bg}
        >
          <span className="relative z-[1] flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-4">
            <Badge promo={promo} />
            <span className="text-[19px] font-bold leading-6 tracking-[-0.01em]">{promo.title}</span>
            {promo.subtitle && <span className="line-clamp-2 text-[13px] leading-[18px] opacity-80">{promo.subtitle}</span>}
            <Cta promo={promo} className="mt-1" />
          </span>
          {promo.imageUrl ? (
            <span className="relative w-[38%] shrink-0">
              <Img src={promo.imageUrl} className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute inset-y-0 left-0 w-8" style={{ background: `linear-gradient(90deg, ${promo.bgTo}, transparent)` }} />
            </span>
          ) : (
            <span className="grid w-[34%] shrink-0 place-items-center pr-2">
              <Icon promo={promo} className="h-[84px] w-[84px]" />
            </span>
          )}
        </PromoLink>
      );
      break;

    case "spotlight":
      body = (
        <PromoLink
          promo={promo}
          preview={preview}
          className="press relative flex aspect-[3/4] w-full flex-col justify-end overflow-hidden rounded-[18px] ring-1 ring-inset ring-white/10"
          style={{ backgroundColor: promo.bgTo, color: promo.textColor }}
        >
          {promo.imageUrl && <Img src={promo.imageUrl} className="absolute inset-0 h-full w-full object-cover" />}
          <span className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/85 to-transparent" />
          <span className="absolute left-2.5 top-2.5 rounded-[8px] bg-black/45 px-2 py-1 text-[12px] font-medium text-white backdrop-blur-md">
            {promo.badge || (promo.kind === "AD" ? "Sponsored" : "Offer")}
          </span>
          <span className="relative flex flex-col gap-2 p-3.5">
            <span className="text-[18px] font-bold leading-[22px]">{promo.title}</span>
            {promo.subtitle && <span className="line-clamp-2 text-[13px] leading-[18px] opacity-85">{promo.subtitle}</span>}
            <Cta promo={promo} />
          </span>
        </PromoLink>
      );
      break;

    case "strip":
      body = (
        <PromoLink
          promo={promo}
          preview={preview}
          className="press relative flex h-[52px] items-center gap-2.5 overflow-hidden rounded-[14px] pl-2 pr-3"
          style={bg}
        >
          {promo.icon ? <Icon promo={promo} className="h-9 w-9" /> : <span className="w-1.5" />}
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
            {promo.badge && <span className="mr-1.5 opacity-70">{promo.badge} ·</span>}
            {promo.title}
            {promo.subtitle && <span className="ml-1.5 font-normal opacity-75">{promo.subtitle}</span>}
          </span>
          {promo.ctaText ? (
            <span className="shrink-0 text-[13px] font-semibold" style={{ color: promo.accent }}>
              {promo.ctaText}
            </span>
          ) : null}
          {promo.ctaHref && <ChevronRight className="h-4 w-4 shrink-0 opacity-80" strokeWidth={2.5} />}
        </PromoLink>
      );
      break;

    case "glass":
      body = (
        <PromoLink
          promo={promo}
          preview={preview}
          className="press relative flex items-center gap-3 overflow-hidden rounded-[22px] p-4 ring-1 ring-inset ring-white/15 backdrop-blur-xl"
          style={{
            background: `linear-gradient(135deg, ${promo.bgFrom}55, ${promo.bgTo}33)`,
            color: promo.textColor,
            boxShadow: "inset 0 1px 0.5px rgb(255 255 255 / 0.35), 0 10px 30px -12px rgb(0 0 0 / 0.5)",
          }}
        >
          {promo.imageUrl ? (
            <Img src={promo.imageUrl} className="h-16 w-16 shrink-0 rounded-[14px] object-cover" />
          ) : (
            <Icon promo={promo} className="h-16 w-16" />
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            {promo.badge && <span className="text-[11px] font-semibold uppercase tracking-[0.04em] opacity-70">{promo.badge}</span>}
            <span className="text-[17px] font-bold leading-[22px]">{promo.title}</span>
            {promo.subtitle && <span className="line-clamp-2 text-[13px] leading-[18px] opacity-80">{promo.subtitle}</span>}
            <Cta promo={promo} className="mt-1.5" />
          </span>
        </PromoLink>
      );
      break;

    case "gradient":
    default:
      body = (
        <PromoLink
          promo={promo}
          preview={preview}
          className="press relative flex min-h-[76px] items-center gap-3 overflow-hidden rounded-[16px] px-3.5 py-3 ring-1 ring-inset ring-white/[0.1]"
          style={{ background: `linear-gradient(180deg, ${promo.bgFrom}, ${promo.bgTo})`, color: promo.textColor }}
        >
          {promo.imageUrl ? (
            <Img src={promo.imageUrl} className="h-12 w-12 shrink-0 rounded-[12px] object-cover" />
          ) : (
            <Icon promo={promo} className="h-12 w-12" />
          )}
          <span className="min-w-0 flex-1">
            {promo.badge && <span className="block text-[11px] font-semibold uppercase tracking-[0.04em] opacity-70">{promo.badge}</span>}
            <span className="block text-[18px] font-semibold leading-6">{promo.title}</span>
            {promo.subtitle && <span className="block truncate text-[12px] leading-4 opacity-80">{promo.subtitle}</span>}
          </span>
          {promo.ctaText && <Cta promo={promo} className="h-7 px-3 text-[12px]" />}
        </PromoLink>
      );
  }

  return (
    <div ref={ref} className={cn("relative", className)}>
      {body}
      {dismiss}
    </div>
  );
}
