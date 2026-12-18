"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { ReportDrawer } from "@/components/report-drawer";

/** Small "Report" link under a written rating (fake, paid or abusive ratings). */
export function ReportRatingButton({ ratingId }: { ratingId: string }) {
  const { status } = useSession();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 text-[11px] font-medium text-white/40 underline-offset-2 hover:underline light:text-black/40"
      >
        Report
      </button>
      <ReportDrawer target={open ? "RATING" : null} targetId={ratingId} signedIn={status === "authenticated"} onClose={() => setOpen(false)} />
    </>
  );
}
