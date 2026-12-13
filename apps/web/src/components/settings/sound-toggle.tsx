"use client";

import { Volume2, VolumeX } from "lucide-react";
import { Switch } from "@/components/ui/switch";

/**
 * Switch row for the app's UI sounds (send, success, credits, scan…).
 * Controlled: the settings page applies the choice when the user taps Save.
 */
export function SoundToggle({ value: on, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors active:bg-white/[0.04] light:active:bg-black/[0.02]">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-gradient-to-br from-pink-500 to-rose-600 text-white">
        {on ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-white light:text-neutral-900">Sounds</span>
        <span className="block truncate text-[12.5px] text-neutral-500">Sent, posted, credits added, QR scanned</span>
      </span>
      <Switch checked={on} onCheckedChange={onChange} aria-label="Sounds" />
    </label>
  );
}
