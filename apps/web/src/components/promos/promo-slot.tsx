"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import type { PromoPlacement, PromoView } from "@/lib/promos-shared";
import { PromoCard } from "@/components/promos/promo-card";

const DISMISSED_KEY = "promo-dismissed";

function readDismissed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

/** Live banners and ads for a placement (admin panel → Banners & ads), minus ones this device hid. */
export function usePromos(placement: PromoPlacement) {
  const { data } = useQuery({
    queryKey: ["promos", placement],
    queryFn: async (): Promise<PromoView[]> => {
      const res = await fetch(`/api/promos?placement=${placement}`);
      if (!res.ok) return [];
      return ((await res.json()) as { promos: PromoView[] }).promos ?? [];
    },
    staleTime: 60_000,
  });
  const [dismissed, setDismissed] = React.useState<string[]>([]);
  React.useEffect(() => setDismissed(readDismissed()), []);
  const dismiss = React.useCallback((id: string) => {
    const next = [...new Set([...readDismissed(), id])].slice(-200);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {}
    setDismissed(next);
  }, []);
  const promos = React.useMemo(() => (data ?? []).filter((p) => !dismissed.includes(p.id)), [data, dismissed]);
  return { promos, dismiss, loaded: data !== undefined };
}

const AUTOPLAY_MS = 5000;

/**
 * Draws a placement's promos: one card on its own, several as a swipeable row
 * with dots that moves on by itself. Renders nothing (or `fallback`) when the
 * admin has nothing live here. It pads itself 16px from the screen edges, so
 * place it full width and give it only vertical spacing.
 */
export function PromoSlot({
  placement,
  className,
  fallback = null,
  autoplay = true,
}: {
  placement: PromoPlacement;
  className?: string;
  fallback?: React.ReactNode;
  autoplay?: boolean;
}) {
  const { promos, dismiss, loaded } = usePromos(placement);
  if (!loaded) return null;
  if (promos.length === 0) return <>{fallback}</>;
  if (promos.length === 1) {
    const p = promos[0]!;
    const tall = p.design === "spotlight";
    return (
      <div className={cn("px-4", tall && "flex justify-center", className)}>
        <PromoCard promo={p} onDismiss={() => dismiss(p.id)} className={tall ? "w-[236px]" : undefined} />
      </div>
    );
  }
  return <PromoRail promos={promos} dismiss={dismiss} className={className} autoplay={autoplay} />;
}

function PromoRail({
  promos,
  dismiss,
  className,
  autoplay,
}: {
  promos: PromoView[];
  dismiss: (id: string) => void;
  className?: string;
  autoplay: boolean;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [active, setActive] = React.useState(0);
  const paused = React.useRef(false);
  // Tall slides sit in a centred row like the spotlight; the rest take most of the width.
  const tall = promos.every((p) => p.design === "spotlight");

  const goTo = React.useCallback((i: number) => {
    const el = ref.current;
    const child = el?.children[i] as HTMLElement | undefined;
    if (!el || !child) return;
    el.scrollTo({ left: child.offsetLeft - (el.clientWidth - child.clientWidth) / 2, behavior: "smooth" });
  }, []);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    Array.from(el.children).forEach((c, i) => {
      const h = c as HTMLElement;
      const d = Math.abs(h.offsetLeft + h.clientWidth / 2 - mid);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    setActive(best);
  };

  React.useEffect(() => {
    if (!autoplay || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (!paused.current && document.visibilityState === "visible") goTo((active + 1) % promos.length);
    }, AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [active, autoplay, goTo, promos.length]);

  return (
    <div className={className}>
      <div
        ref={ref}
        onScroll={onScroll}
        onPointerDown={() => (paused.current = true)}
        onPointerUp={() => setTimeout(() => (paused.current = false), 4000)}
        data-swipe-zone
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto"
        style={tall ? { paddingInline: "calc(50% - 118px)" } : { paddingInline: "16px", scrollPaddingInline: "16px" }}
      >
        {promos.map((p, i) => (
          <PromoCard
            key={p.id}
            promo={p}
            onDismiss={() => dismiss(p.id)}
            className={cn(
              "shrink-0 snap-center transition-[transform,opacity] duration-300",
              tall ? "w-[236px]" : "w-[88%]",
              tall && i !== active && "scale-[0.92] opacity-60",
            )}
          />
        ))}
      </div>
      <div className="mt-2.5 flex justify-center gap-1.5">
        {promos.map((p, i) => (
          <button
            key={p.id}
            type="button"
            aria-label={`Show ${i + 1} of ${promos.length}`}
            onClick={() => goTo(i)}
            className={cn("h-1.5 rounded-full transition-all duration-300", i === active ? "w-4 bg-current opacity-90" : "w-1.5 bg-current opacity-30")}
          />
        ))}
      </div>
    </div>
  );
}
