"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Ban, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Group } from "@/components/settings/settings-form";
import { setBlocked } from "@/components/profile-safety-actions";

interface Blocked {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
}

/** Settings > Blocked accounts: everyone you've blocked, with Unblock. */
export default function BlockedAccountsPage() {
  const [list, setList] = useState<Blocked[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/users/me/blocks")
      .then((r) => (r.ok ? r.json() : { blocks: [] }))
      .then((d: { blocks: Blocked[] }) => setList(d.blocks))
      .catch(() => setList([]));
  }, []);

  async function unblock(id: string) {
    setBusy(id);
    const next = await setBlocked(id, false);
    setBusy(null);
    if (next === false) setList((l) => (l ?? []).filter((b) => b.id !== id));
  }

  return (
    <main className="min-h-dvh bg-black px-4 pb-12 text-white light:bg-neutral-50 light:text-neutral-900">
      <PageHeader title="Blocked accounts" fallbackHref="/settings" />
      <div className="pt-4">
        {list === null ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
          </div>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <Ban className="h-8 w-8 text-neutral-600" />
            <p className="mt-3 text-[15px] font-medium">You haven&apos;t blocked anyone</p>
            <p className="mt-1 max-w-xs text-[13px] text-neutral-500">
              Block someone from the ⋯ menu on their profile or from a chat. They won&apos;t be told.
            </p>
          </div>
        ) : (
          <Group footer="Blocked people can't message you, and you won't see their posts, comments or profile.">
            {list.map((b) => (
              <div key={b.id} className="flex items-center gap-3 px-4 py-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.avatarUrl ?? "/icons/avatar-placeholder.svg"} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                <Link href={`/u/${b.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">{b.name}</p>
                  {b.username && <p className="truncate text-[12px] text-neutral-500">@{b.username}</p>}
                </Link>
                <button
                  type="button"
                  disabled={busy === b.id}
                  onClick={() => void unblock(b.id)}
                  className="h-8 shrink-0 rounded-full bg-white/[0.08] px-3.5 text-[13px] font-semibold disabled:opacity-50 light:bg-black/[0.06]"
                >
                  {busy === b.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Unblock"}
                </button>
              </div>
            ))}
          </Group>
        )}
      </div>
    </main>
  );
}
