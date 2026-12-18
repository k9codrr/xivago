"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Flag, MoreHorizontal, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Haptic } from "@/components/ui/haptic";
import { haptic } from "@/lib/haptics";
import { ReportDrawer } from "@/components/report-drawer";

/** Block or unblock `userId`. Resolves to the new state, or null on failure. */
export async function setBlocked(userId: string, block: boolean): Promise<boolean | null> {
  const res = await fetch(`/api/users/${userId}/block`, { method: block ? "POST" : "DELETE" }).catch(() => null);
  if (!res?.ok) {
    const data = await res?.json().catch(() => null);
    toast.error(data?.error?.message ?? (block ? "Could not block this user." : "Could not unblock this user."));
    return null;
  }
  void haptic("success");
  toast.success(block ? "Blocked. They can't message you and you won't see their posts." : "Unblocked.");
  return block;
}

/**
 * The ⋯ button on someone else's profile: Share, Report and Block (Apple 1.2,
 * Google Play UGC). Same round button as the share button it replaces.
 */
export function ProfileMoreButton({
  userId,
  name,
  signedIn,
  initialBlocked,
}: {
  userId: string;
  name: string;
  signedIn: boolean;
  initialBlocked: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [blocked, setBlockedState] = useState(initialBlocked);
  const [busy, setBusy] = useState(false);

  async function share() {
    setOpen(false);
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: document.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      /* cancelled */
    }
  }

  async function toggleBlock() {
    if (!signedIn) {
      router.push(`/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setBusy(true);
    const next = await setBlocked(userId, !blocked);
    setBusy(false);
    if (next === null) return;
    setBlockedState(next);
    setOpen(false);
    router.refresh();
  }

  const row =
    "flex w-full items-center gap-3 px-5 py-3.5 text-left text-[15px] transition-colors active:bg-white/[0.04] light:active:bg-black/[0.03] disabled:opacity-50";

  return (
    <>
      <Haptic type="light">
        <button
          onClick={() => setOpen(true)}
          aria-label="More"
          className="grid h-10 w-10 place-items-center rounded-full bg-black/40 text-white backdrop-blur transition active:scale-95"
        >
          <MoreHorizontal className="h-5 w-5" />
        </button>
      </Haptic>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="mx-auto max-w-md rounded-t-3xl pb-[max(env(safe-area-inset-bottom),1rem)]">
          <DrawerHeader className="text-left">
            <DrawerTitle className="truncate text-base font-semibold">{name}</DrawerTitle>
            <DrawerDescription className="sr-only">Profile options</DrawerDescription>
          </DrawerHeader>
          <button type="button" className={row} onClick={share}>
            <Share2 className="h-4 w-4 text-neutral-400" /> Share profile
          </button>
          <button
            type="button"
            className={row}
            onClick={() => {
              setOpen(false);
              setReporting(true);
            }}
          >
            <Flag className="h-4 w-4 text-neutral-400" /> Report
          </button>
          <button type="button" className={`${row} text-red-500`} onClick={toggleBlock} disabled={busy}>
            <Ban className="h-4 w-4" /> {blocked ? "Unblock" : "Block"}
          </button>
          {!blocked && (
            <p className="px-5 pt-1 text-[12px] leading-relaxed text-neutral-500">
              Blocking stops {name} from messaging you and hides their posts and profile from you. They aren&apos;t told.
            </p>
          )}
        </DrawerContent>
      </Drawer>

      <ReportDrawer
        target={reporting ? "USER" : null}
        targetId={userId}
        signedIn={signedIn}
        onClose={() => setReporting(false)}
      />
    </>
  );
}

/** "Unblock" button shown on a profile you've blocked. */
export function UnblockButton({ userId }: { userId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const next = await setBlocked(userId, false);
        setBusy(false);
        if (next === false) router.refresh();
      }}
      className="mt-4 h-10 rounded-full bg-white px-5 text-[14px] font-semibold text-black active:scale-95 disabled:opacity-50 light:bg-neutral-900 light:text-white"
    >
      Unblock
    </button>
  );
}
