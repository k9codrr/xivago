"use client";

import { useState } from "react";
import { Menu, Search } from "lucide-react";
import { XivagoLogo } from "@/components/xivago-logo";
import { useCustomPullToRefresh } from "@/components/logo-pull-to-refresh";

/** Demo: fake feed + a 1.5s mock refresh, to try the Xivago pull-to-refresh logo. */

const NAMES = ["Aarav Mehta", "Disha Chawla", "Jitendra Arora", "Mr Syed Ali", "Aryan Rohilla", "Maya Chen"];
const LINES = [
  "Looking for a wedding photographer in Pune next month.",
  "Need a React dev for a two-week sprint. Remote is fine.",
  "Anyone know a good tailor near Sector 18?",
  "Offering home tutoring for class 10 maths.",
  "Moving out this weekend: need packers for a 2BHK.",
  "Plumber needed today, kitchen sink is leaking.",
];

function makePost(i: number) {
  return { id: `${Date.now()}-${i}`, name: NAMES[i % NAMES.length]!, text: LINES[(i * 5) % LINES.length]!, mins: (i * 7) % 59 + 1 };
}

export default function RefreshLogoDemo() {
  const [posts, setPosts] = useState(() => Array.from({ length: 12 }, (_, i) => makePost(i)));
  const [refreshes, setRefreshes] = useState(0);

  useCustomPullToRefresh(async () => {
    await new Promise((r) => setTimeout(r, 1500));
    setRefreshes((n) => n + 1);
    setPosts((prev) => [...Array.from({ length: 2 }, (_, i) => ({ ...makePost(prev.length + i), mins: 0 })), ...prev]);
  });

  return (
    <main className="min-h-dvh bg-[#101010] pb-32 text-white">
      <header className="relative flex items-center justify-between px-4 pb-2 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <button type="button" aria-label="Menu" className="flex h-11 w-11 items-center justify-center rounded-full text-white/80">
          <Menu className="h-5 w-5" />
        </button>
        <span data-ptr-anchor className="pointer-events-none absolute left-1/2 flex h-11 -translate-x-1/2 items-center">
          <XivagoLogo height={30} />
        </span>
        <button type="button" aria-label="Search" className="flex h-11 w-11 items-center justify-center rounded-full text-white/80">
          <Search className="h-5 w-5" />
        </button>
      </header>

      <p className="px-4 pb-3 text-center text-xs text-white/40">
        Pull down to refresh · {refreshes} refresh{refreshes === 1 ? "" : "es"}
      </p>

      <ul className="divide-y divide-white/[0.06]">
        {posts.map((p) => (
          <li key={p.id} className="flex gap-3 px-4 py-3.5 animate-in fade-in duration-500">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-semibold">
              {p.name.charAt(0)}
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">
                {p.name} <span className="font-normal text-white/40">· {p.mins ? `${p.mins}m` : "now"}</span>
              </p>
              <p className="mt-0.5 text-[15px] leading-6 text-white/85">{p.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
