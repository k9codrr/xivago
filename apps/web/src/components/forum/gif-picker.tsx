"use client";

import { useEffect, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import type { GifItem } from "@/app/api/gifs/route";

interface GifPickerProps {
  open: boolean;
  onClose: () => void;
  onSelect: (gif: GifItem) => void;
}

export function GifPicker({ open, onClose, onSelect }: GifPickerProps) {
  const [query, setQuery] = useState("");
  const [gifs, setGifs] = useState<GifItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/gifs?q=${encodeURIComponent(query.trim())}`, {
          signal: ctrl.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { gifs?: GifItem[] };
          setGifs(data.gifs ?? []);
        }
      } catch {
        // Ignore aborted requests.
      } finally {
        setLoading(false);
      }
    }, query ? 220 : 0);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [open, query]);

  if (!open) return null;

  return (
    <div className="mb-2 overflow-hidden rounded-2xl border border-white/15 bg-[#121216] p-3 shadow-2xl light:border-black/15 light:bg-white">
      <div className="mb-2.5 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400 light:text-neutral-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search GIFs…"
            className="h-9 w-full rounded-full bg-white/10 pl-8 pr-3 text-sm text-white outline-none placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-white/25 light:bg-black/[0.06] light:text-neutral-900 light:placeholder:text-neutral-500 light:focus-visible:ring-black/20"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close GIF picker"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-neutral-300 hover:bg-white/20 light:bg-black/[0.06] light:text-neutral-700 light:hover:bg-black/[0.12]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {loading && gifs.length === 0 ? (
        <div className="flex h-36 items-center justify-center text-neutral-400 light:text-neutral-500">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : (
        <div className="grid max-h-56 grid-cols-3 gap-1.5 overflow-y-auto pr-0.5">
          {gifs.map((gif) => (
            <button
              key={gif.id}
              type="button"
              onClick={() => {
                onSelect(gif);
                onClose();
              }}
              className="group relative aspect-square overflow-hidden rounded-xl bg-neutral-900 focus-visible:ring-2 focus-visible:ring-brand-500 light:bg-white"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={gif.previewUrl}
                alt={gif.title}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-105"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
