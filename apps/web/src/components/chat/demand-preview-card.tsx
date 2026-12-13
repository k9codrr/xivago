"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBudgetRange } from "@/lib/money";
import { withPriceUnit } from "@/lib/price-units";

interface PreviewDemand {
  id: string;
  summary: string;
  postType?: "PROMOTE" | "REQUIREMENT" | null;
  mediaUrls?: string[];
  budgetMin: number | null;
  budgetMax: number | null;
  priceUnit?: string | null;
}

const isVideoUrl = (url: string) => /\.(mp4|webm|mov)(\?.*)?$/i.test(url);

/**
 * Preview of the offer/request a chat message links to (e.g. the post someone
 * showed interest in), so the provider knows which post it's about.
 */
export function DemandPreviewCard({ demandId, isMine }: { demandId: string; isMine: boolean }) {
  const { data, isLoading } = useQuery({
    queryKey: ["demand-preview", demandId],
    queryFn: async (): Promise<PreviewDemand | "gone"> => {
      const res = await fetch(`/api/demands/${demandId}`);
      if (res.status === 404 || res.status === 410) return "gone";
      if (!res.ok) throw new Error("preview failed");
      return ((await res.json()) as { demand: PreviewDemand }).demand;
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const shell = cn("mx-1.5 mt-1.5 block overflow-hidden rounded-[12px]", isMine ? "bg-black/20" : "bg-white/[0.07] light:bg-black/[0.04]");

  if (isLoading) {
    return (
      <div className={shell}>
        <div className="flex items-center gap-2.5 p-2">
          <div className="h-14 w-14 shrink-0 animate-pulse rounded-[10px] bg-white/10 light:bg-black/[0.06]" />
          <div className="flex-1 space-y-1.5">
            <div className="h-2.5 w-14 animate-pulse rounded bg-white/10 light:bg-black/[0.06]" />
            <div className="h-3 w-full animate-pulse rounded bg-white/10 light:bg-black/[0.06]" />
          </div>
        </div>
      </div>
    );
  }

  if (!data || data === "gone") {
    return (
      <div className={cn(shell, "px-3 py-2.5 text-[13px] text-white/55 light:text-black/55")}>This post is no longer available.</div>
    );
  }

  const cover = data.mediaUrls?.find((u) => !isVideoUrl(u));
  const isOffer = data.postType === "PROMOTE";
  const price = withPriceUnit(formatBudgetRange(data.budgetMin, data.budgetMax), data.priceUnit ?? null);

  return (
    <Link href={`/demands/${data.id}`} onClick={(e) => e.stopPropagation()} className={shell}>
      <div className="flex items-center gap-2.5 p-2">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="h-14 w-14 shrink-0 rounded-[10px] object-cover" />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#FFB547] to-[#F0700F]">
            {isOffer ? <span className="text-[20px] font-extrabold italic text-white light:text-neutral-900">X</span> : <ImageOff className="h-5 w-5 text-white/80 light:text-black/80" />}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className={cn("text-[11px] font-bold", isOffer ? "text-[#FFB547]" : "text-[#64D2FF]")}>
            {isOffer ? "Offer" : "Request"}
          </p>
          <p className="line-clamp-2 text-[14px] font-medium leading-[18px] text-white light:text-neutral-900">{data.summary}</p>
          {price && <p className="mt-0.5 truncate text-[12.5px] font-semibold text-white/70 light:text-black/70">{price}</p>}
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-white/40 light:text-black/40" />
      </div>
    </Link>
  );
}
