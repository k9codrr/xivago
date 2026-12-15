"use client";

import Link from "next/link";
import { ArrowDown, ChevronLeft, Plus } from "lucide-react";
import { CatIcon } from "@/components/home/shared";
import { usePostModal } from "@/components/post-modal-provider";
import { alpha } from "@/components/home/home-theme";

/**
 * Top of a category page: icon, name, one line on what happens here, and the
 * two things people come to do (post a request, or look at open posts).
 */
export function NicheHero({
  id,
  name,
  tint,
  topicCount,
  backHref = "/",
}: {
  id: string;
  name: string;
  tint: string;
  topicCount: number;
  backHref?: string;
}) {
  const { openPostModal } = usePostModal();

  return (
    <header className="relative px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <Link
        href={backHref}
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.08] backdrop-blur-2xl light:border-black/[0.12] light:bg-white/70"
        aria-label="Back"
      >
        <ChevronLeft className="h-5 w-5" />
      </Link>

      <div className="mt-5 flex items-center gap-4">
        <span
          className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-[20px] ring-1 ring-inset ring-white/10 light:ring-black/[0.06]"
          style={{ background: `linear-gradient(160deg, ${alpha(tint, 0.35)}, ${alpha(tint, 0.08)})` }}
        >
          <CatIcon id={id} className="h-[52px] w-[52px]" />
        </span>
        <div className="min-w-0">
          <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.025em]">{name}</h1>
          <p className="mt-1 text-[14px] text-white/60 light:text-neutral-500">
            {topicCount} topics · experts reply to your post
          </p>
        </div>
      </div>

      <div className="mt-5 flex gap-2.5">
        <button
          type="button"
          onClick={openPostModal}
          className="press flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-black light:bg-neutral-900 light:text-white"
        >
          <Plus className="h-[18px] w-[18px]" strokeWidth={2.5} />
          Post a request
        </button>
        <a
          href="#open-posts"
          className="press flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-white/[0.08] text-[15px] font-semibold ring-1 ring-inset ring-white/10 light:bg-white light:ring-black/10"
        >
          <ArrowDown className="h-[18px] w-[18px]" strokeWidth={2.25} />
          Open posts
        </a>
      </div>

      {/* The whole flow in one line, so nobody has to guess what the list below is for. */}
      <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="How it works">
        {["Pick a topic", "Choose an expert", "Post & get offers"].map((step, i) => (
          <li
            key={step}
            className="flex items-center gap-2 rounded-2xl bg-white/[0.05] px-2.5 py-2 ring-1 ring-inset ring-white/[0.06] light:bg-white light:ring-black/[0.06]"
          >
            <span
              className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white"
              style={{ backgroundColor: tint }}
            >
              {i + 1}
            </span>
            <span className="text-[12px] font-medium leading-tight text-white/80 light:text-neutral-700">{step}</span>
          </li>
        ))}
      </ol>
    </header>
  );
}
