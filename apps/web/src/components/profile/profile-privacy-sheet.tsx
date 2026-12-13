"use client";

import { useEffect, useState } from "react";
import { Eye, Lock, Megaphone, Repeat2, Tag, Users, LayoutGrid, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet } from "@/components/ui/glass-sheet";
import { Switch } from "@/components/ui/switch";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { DEFAULT_PROFILE_PRIVACY, type ProfilePrivacy } from "@/lib/profile-privacy";

const SECTIONS: { key: keyof ProfilePrivacy; label: string; hint: string; icon: LucideIcon }[] = [
  { key: "showPosts", label: "Feed posts", hint: "Posts you shared in the feed", icon: LayoutGrid },
  { key: "showOffers", label: "Offers", hint: "Services you offer", icon: Tag },
  { key: "showRequests", label: "Requests", hint: "What you're looking for", icon: Megaphone },
  { key: "showReposts", label: "Reposts", hint: "Posts you reposted", icon: Repeat2 },
  { key: "showCommunities", label: "Communities", hint: "Communities you've joined", icon: Users },
  { key: "showFollowCounts", label: "Follower counts", hint: "Followers and following numbers", icon: Eye },
];

/**
 * Lets the owner decide what visitors see on their public profile. Every switch
 * saves straight away (optimistic, rolled back if the server refuses).
 */
export function ProfilePrivacySheet({
  open,
  onClose,
  initial,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  initial: ProfilePrivacy;
  onChange?: (privacy: ProfilePrivacy) => void;
}) {
  const [privacy, setPrivacy] = useState<ProfilePrivacy>(initial ?? DEFAULT_PROFILE_PRIVACY);
  useEffect(() => setPrivacy(initial), [initial]);

  async function update(patch: Partial<ProfilePrivacy>) {
    void haptic("selection");
    const before = privacy;
    const next = { ...privacy, ...patch };
    setPrivacy(next);
    onChange?.(next);
    const res = await fetch("/api/users/me/privacy", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (!res?.ok) {
      setPrivacy(before);
      onChange?.(before);
      void haptic("error");
      toast.error("Couldn't save. Try again.");
    }
  }

  const locked = privacy.isPrivate;

  return (
    <GlassSheet open={open} onClose={onClose} title="Profile privacy">
      <div className="space-y-5 px-4 pb-4 pt-1">
        {/* Master switch */}
        <label className="flex cursor-pointer items-center gap-3 rounded-[20px] bg-white/[0.07] p-4 ring-1 ring-white/10 light:bg-black/[0.04] light:ring-black/10">
          <span
            className={cn(
              "grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors",
              locked ? "bg-white text-black light:bg-neutral-900 light:text-white" : "bg-white/10 text-white light:bg-black/[0.06] light:text-neutral-900",
            )}
          >
            <Lock className="h-[18px] w-[18px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold">Private profile</span>
            <span className="block text-[13px] leading-snug text-white/55 light:text-black/55">
              {locked
                ? "Visitors only see your name and photo."
                : "Anyone can see your profile. Choose what's shown below."}
            </span>
          </span>
          <Switch checked={locked} onCheckedChange={(v) => update({ isPrivate: v })} aria-label="Private profile" />
        </label>

        <div>
          <p className="mb-2 px-1 text-[13px] font-medium text-white/50 light:text-black/50">Show on your public profile</p>
          <div
            className={cn(
              "divide-y divide-white/[0.08] overflow-hidden rounded-[20px] bg-white/[0.07] ring-1 ring-white/10 transition-opacity light:divide-black/[0.08] light:bg-black/[0.04] light:ring-black/10",
              locked && "pointer-events-none opacity-40",
            )}
            aria-disabled={locked}
          >
            {SECTIONS.map(({ key, label, hint, icon: Icon }) => (
              <label key={key} className="flex cursor-pointer items-center gap-3 px-4 py-3">
                <Icon className="h-5 w-5 shrink-0 text-white/75 light:text-black/75" strokeWidth={1.8} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{label}</span>
                  <span className="block truncate text-[12px] text-white/45 light:text-black/45">{hint}</span>
                </span>
                <Switch
                  size="sm"
                  checked={privacy[key]}
                  disabled={locked}
                  onCheckedChange={(v) => update({ [key]: v })}
                  aria-label={`Show ${label.toLowerCase()}`}
                />
              </label>
            ))}
          </div>
          <p className="mt-2 px-1 text-[12px] leading-snug text-white/40 light:text-black/40">
            Your responses are always private. You always see everything on your own profile.
          </p>
        </div>
      </div>
    </GlassSheet>
  );
}
