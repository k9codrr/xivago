import { cn } from "@/lib/utils";

/**
 * Loading placeholders shaped like the real screens, so a page never opens on
 * a blank (white) frame while its data streams in. Server-safe: no hooks.
 */
export function Bone({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton-bone rounded-xl", className)} />;
}

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="min-h-dvh bg-background">
      {children}
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** Header row: menu, title, search and wallet pills. */
function HeaderBones() {
  return (
    <div className="flex items-center gap-3 px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <Bone className="h-10 w-10 rounded-full" />
      <Bone className="h-6 w-24" />
      <div className="flex-1" />
      <Bone className="h-10 w-10 rounded-full" />
      <Bone className="h-10 w-20 rounded-full" />
    </div>
  );
}

function CardBones() {
  return (
    <div className="space-y-3 rounded-3xl border border-white/[0.06] p-4 light:border-black/[0.06]">
      <div className="flex items-center gap-3">
        <Bone className="h-10 w-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <Bone className="h-3.5 w-2/5" />
          <Bone className="h-3 w-1/4" />
        </div>
      </div>
      <Bone className="h-4 w-11/12" />
      <Bone className="h-4 w-3/4" />
      <div className="flex gap-2 pt-1">
        <Bone className="h-7 w-20 rounded-full" />
        <Bone className="h-7 w-16 rounded-full" />
      </div>
    </div>
  );
}

/** Home feed: header, greeting, hero, categories, tabs and cards. */
export function FeedSkeleton() {
  return (
    <Frame label="Loading your feed">
      <HeaderBones />
      <div className="space-y-2 px-4 pt-6">
        <Bone className="h-8 w-3/5" />
        <Bone className="h-4 w-2/5" />
      </div>
      <div className="px-4 pt-5">
        <Bone className="h-44 w-full rounded-[28px]" />
      </div>
      <div className="flex gap-4 overflow-hidden px-4 pt-6">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex shrink-0 flex-col items-center gap-2">
            <Bone className="h-14 w-14 rounded-2xl" />
            <Bone className="h-3 w-12" />
          </div>
        ))}
      </div>
      <div className="flex gap-2 px-4 pt-6">
        <Bone className="h-[38px] flex-1 rounded-full" />
        <Bone className="h-[38px] w-[46px] rounded-full" />
      </div>
      <div className="space-y-3 px-4 pt-4 pb-28">
        <CardBones />
        <CardBones />
      </div>
    </Frame>
  );
}

/** Own profile tab: cover, avatar, name, stats, posts. */
export function ProfileSkeleton() {
  return (
    <Frame label="Loading profile">
      <div className="px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <div className="flex justify-end gap-2">
          <Bone className="h-10 w-10 rounded-full" />
          <Bone className="h-10 w-10 rounded-full" />
        </div>
        <div className="flex flex-col items-center gap-3 pt-6">
          <Bone className="h-24 w-24 rounded-full" />
          <Bone className="h-6 w-40" />
          <Bone className="h-4 w-28" />
        </div>
        <div className="grid grid-cols-3 gap-3 pt-6">
          <Bone className="h-16 rounded-2xl" />
          <Bone className="h-16 rounded-2xl" />
          <Bone className="h-16 rounded-2xl" />
        </div>
        <div className="flex gap-3 pt-5">
          <Bone className="h-11 flex-1 rounded-full" />
          <Bone className="h-11 flex-1 rounded-full" />
        </div>
        <div className="space-y-3 pt-6 pb-28">
          <CardBones />
          <CardBones />
        </div>
      </div>
    </Frame>
  );
}

/** Any other page: back button, title and a few content rows. */
export function PageSkeleton() {
  return (
    <Frame label="Loading">
      <div className="mx-auto max-w-md px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <div className="flex items-center gap-3">
          <Bone className="h-10 w-10 rounded-full" />
          <Bone className="h-6 w-1/3" />
        </div>
        <Bone className="mt-6 h-52 w-full rounded-[28px]" />
        <div className="space-y-3 pt-5">
          <Bone className="h-6 w-3/4" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-5/6" />
          <Bone className="h-4 w-2/3" />
        </div>
        <div className="space-y-3 pt-6 pb-28">
          <CardBones />
        </div>
      </div>
    </Frame>
  );
}
