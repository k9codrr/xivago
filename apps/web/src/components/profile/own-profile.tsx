"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BadgeCheck,
  ChevronRight,
  Crown,
  Globe,
  Link2,
  Lock,
  MapPin,
  Menu,
  Plus,
  QrCode,
  Settings,
  ShieldCheck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import type { ProfilePrivacy } from "@/lib/profile-privacy";
import { GlassSheet } from "@/components/ui/glass-sheet";
import { SignOutButton } from "@/components/sign-out-button";
import { ProfileQrModal } from "@/components/profile-qr-modal";
import { ProfilePrivacySheet } from "@/components/profile/profile-privacy-sheet";
import { CommunityHighlights, ProfileContentTabs, profileTabsFor } from "@/components/profile/profile-content";

export interface OwnProfileData {
  id: string;
  name: string;
  username: string | null;
  bio: string | null;
  headline: string | null;
  avatarUrl: string | null;
  companyName: string | null;
  website: string | null;
  location: string | null;
  services: string[];
  creditBalance: number;
  isPro: boolean;
  isAdmin: boolean;
  postCount: number;
  followerCount: number;
  followingCount: number;
  privacy: ProfilePrivacy;
}

function compact(n: number) {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}K`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

/**
 * The signed-in user's own profile, laid out like Instagram's: identity row with
 * stats, bio and link chips, Edit / Share / Privacy buttons, joined communities as
 * highlights, then an icon tab strip: Posts, Offers, Requests, Reposts, Responses.
 */
export function OwnProfile({ user }: { user: OwnProfileData }) {
  const router = useRouter();
  const [privacy, setPrivacy] = useState(user.privacy);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const avatar = user.avatarUrl ?? "/icons/avatar-placeholder.svg";
  const handle = user.username ?? user.name;
  const website = user.website?.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const tabs = profileTabsFor(privacy, true, false);

  async function share() {
    void haptic("light");
    const url = `${window.location.origin}/u/${user.id}`;
    try {
      if (navigator.share) await navigator.share({ title: user.name, url });
      else {
        await navigator.clipboard.writeText(url);
        void haptic("success");
        toast.success("Profile link copied");
      }
    } catch {
      /* cancelled */
    }
  }

  function back() {
    void haptic("light");
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  return (
    <main className="dark min-h-dvh bg-[#0b0b0d] pb-16 text-white">
      {/* ── Top bar ── */}
      <header
        className="flex h-14 items-center gap-2 px-2"
        style={{ marginTop: "env(safe-area-inset-top)" }}
      >
        <button type="button" onClick={back} aria-label="Back" className="grid h-10 w-10 place-items-center rounded-full active:bg-white/10">
          <ArrowLeft className="h-6 w-6" />
        </button>
        <button
          type="button"
          onClick={() => {
            void haptic("light");
            setPrivacyOpen(true);
          }}
          className="flex min-w-0 flex-1 items-center gap-1.5 px-1 text-left"
          aria-label="Profile privacy"
        >
          {privacy.isPrivate && <Lock className="h-4 w-4 shrink-0" strokeWidth={2.4} />}
          <span className="truncate text-[20px] font-bold tracking-tight">{handle}</span>
          {user.isPro && <BadgeCheck className="h-5 w-5 shrink-0 fill-sky-500 text-[#0b0b0d]" />}
        </button>
        <button
          type="button"
          onClick={() => {
            void haptic("light");
            setQrOpen(true);
          }}
          aria-label="My QR code"
          className="grid h-10 w-10 place-items-center rounded-full active:bg-white/10"
        >
          <QrCode className="h-6 w-6" />
        </button>
        <button
          type="button"
          onClick={() => {
            void haptic("light");
            setMenuOpen(true);
          }}
          aria-label="Menu"
          className="grid h-10 w-10 place-items-center rounded-full active:bg-white/10"
        >
          <Menu className="h-6 w-6" />
        </button>
      </header>

      {/* ── Identity row: avatar (with note bubble) · name pill + stats ── */}
      <section className="flex items-start gap-5 px-4 pt-6">
        <div className="relative shrink-0">
          <Link
            href="/profile/edit"
            className="absolute -top-7 left-0 z-10 max-w-[150px] rounded-2xl bg-white/[0.12] px-3 py-1.5 text-[12px] leading-tight text-white/80 shadow-lg backdrop-blur-xl"
          >
            <span className="line-clamp-2">{user.headline || "Add a note…"}</span>
            <span aria-hidden className="absolute -bottom-1 left-6 h-2.5 w-2.5 rotate-45 bg-white/[0.12]" />
          </Link>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={avatar}
            alt={user.name}
            className="h-[92px] w-[92px] rounded-full bg-neutral-800 object-cover"
          />
          <Link
            href="/profile/edit"
            aria-label="Change photo"
            className="absolute bottom-0 right-0 grid h-7 w-7 place-items-center rounded-full border-[3px] border-[#0b0b0d] bg-white text-black"
          >
            <Plus className="h-4 w-4" strokeWidth={3} />
          </Link>
        </div>

        <div className="min-w-0 flex-1 pt-1">
          <p className="inline-flex max-w-full items-center gap-1 rounded-xl bg-white px-3 py-1 text-[18px] font-bold tracking-tight text-black">
            <span className="truncate">{user.name}</span>
            {user.isPro && <Crown className="h-4 w-4 shrink-0 fill-amber-400 text-amber-500" />}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-1">
            <Stat value={user.postCount} label={user.postCount === 1 ? "post" : "posts"} />
            <Stat value={user.followerCount} label={user.followerCount === 1 ? "follower" : "followers"} href={`/u/${user.id}/followers`} />
            <Stat value={user.followingCount} label="following" href={`/u/${user.id}/following`} />
          </div>
        </div>
      </section>

      {/* ── Bio ── */}
      <section className="px-4 pt-4">
        {user.companyName && <p className="text-[14px] font-semibold text-white/90">{user.companyName}</p>}
        {user.bio && <p className="whitespace-pre-line text-[15px] leading-snug text-white">{user.bio}</p>}

        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto" data-swipe-zone>
          {user.username && <Chip icon={Link2}>@{user.username}</Chip>}
          {user.location && <Chip icon={MapPin}>{user.location}</Chip>}
          {website && (
            <Chip icon={Globe} href={user.website!}>
              {website}
            </Chip>
          )}
          <Link
            href="/profile/edit"
            className="flex shrink-0 items-center gap-1 rounded-full border border-white/15 px-3 py-1.5 text-[13px] font-medium text-white/85"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </Link>
        </div>
      </section>

      {/* ── Actions ── */}
      <section className="flex gap-2 px-4 pt-4">
        <ActionButton href="/profile/edit">Edit profile</ActionButton>
        <ActionButton onClick={share}>Share profile</ActionButton>
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => {
            void haptic("light");
            setPrivacyOpen(true);
          }}
          aria-label="Profile privacy"
          className={cn(
            "grid h-9 w-11 shrink-0 place-items-center rounded-xl transition-colors",
            privacy.isPrivate ? "bg-white text-black" : "bg-white/[0.12] text-white",
          )}
        >
          <Lock className="h-[18px] w-[18px]" />
        </motion.button>
      </section>

      {/* ── Communities as highlights ── */}
      <section className="pt-5">
        <CommunityHighlights userId={user.id} isSelf />
      </section>

      {/* ── Tabs: posts · offers · requests · reposts · responses ── */}
      <section className="mt-4">
        <ProfileContentTabs userId={user.id} tabs={tabs} isSelf />
      </section>

      <ProfilePrivacySheet
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        initial={privacy}
        onChange={setPrivacy}
      />

      <ProfileQrModal open={qrOpen} onClose={() => setQrOpen(false)} userId={user.id} name={user.name} />

      <GlassSheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <nav className="px-3 pb-2 pt-3">
          <MenuRow href="/settings" icon={Settings} label="Settings" onNavigate={() => setMenuOpen(false)} />
          <MenuRow
            icon={Lock}
            label="Profile privacy"
            detail={privacy.isPrivate ? "Private" : "Public"}
            onClick={() => {
              setMenuOpen(false);
              setPrivacyOpen(true);
            }}
          />
          <MenuRow
            href="/credits"
            icon={Wallet}
            label="Wallet"
            detail={`${user.creditBalance} credits`}
            onNavigate={() => setMenuOpen(false)}
          />
          <MenuRow
            href="/checkout"
            icon={Crown}
            label={user.isPro ? "Manage PRO" : "Upgrade to PRO"}
            onNavigate={() => setMenuOpen(false)}
          />
          {user.isAdmin && (
            <MenuRow href="/admin" icon={ShieldCheck} label="Admin panel" onNavigate={() => setMenuOpen(false)} />
          )}
          <div className="mt-2 overflow-hidden rounded-2xl bg-white/[0.06] [&_button]:h-12 [&_button]:rounded-none [&_button]:text-[16px] [&_button]:font-medium [&_button]:text-red-400 [&_button:hover]:bg-red-500/10">
            <SignOutButton />
          </div>
        </nav>
      </GlassSheet>
    </main>
  );
}

function Stat({ value, label, href }: { value: number; label: string; href?: string }) {
  const body = (
    <>
      <span className="block text-[18px] font-bold leading-tight tabular-nums">{compact(value)}</span>
      <span className="block text-[14px] leading-tight text-white/85">{label}</span>
    </>
  );
  return href ? (
    <Link href={href} className="min-w-0 active:opacity-60">
      {body}
    </Link>
  ) : (
    <div className="min-w-0">{body}</div>
  );
}

function Chip({ icon: Icon, children, href }: { icon: LucideIcon; children: React.ReactNode; href?: string }) {
  const cls =
    "flex max-w-[220px] shrink-0 items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-[13px] font-medium text-white/90";
  const inner = (
    <>
      <Icon className="h-3.5 w-3.5 shrink-0 text-white/60" />
      <span className="truncate">{children}</span>
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noreferrer noopener" className={cls}>
      {inner}
    </a>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

function ActionButton({ href, onClick, children }: { href?: string; onClick?: () => void; children: React.ReactNode }) {
  const cls =
    "flex h-9 flex-1 items-center justify-center rounded-xl bg-white/[0.12] text-[14px] font-semibold text-white transition active:scale-[0.97] active:bg-white/20";
  return href ? (
    <Link href={href} className={cls} onClick={() => void haptic("light")}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  );
}

function MenuRow({
  href,
  icon: Icon,
  label,
  detail,
  onClick,
  onNavigate,
}: {
  href?: string;
  icon: LucideIcon;
  label: string;
  detail?: string;
  onClick?: () => void;
  onNavigate?: () => void;
}) {
  const inner = (
    <>
      <Icon className="h-[22px] w-[22px] shrink-0 text-white/85" strokeWidth={1.8} />
      <span className="flex-1 text-[16px] font-medium">{label}</span>
      {detail && <span className="text-[13px] text-white/45">{detail}</span>}
      <ChevronRight className="h-4 w-4 text-white/30" />
    </>
  );
  const cls = "flex w-full items-center gap-3.5 rounded-2xl px-3 py-3.5 text-left active:bg-white/[0.08]";
  return href ? (
    <Link
      href={href}
      className={cls}
      onClick={() => {
        void haptic("light");
        onNavigate?.();
      }}
    >
      {inner}
    </Link>
  ) : (
    <button
      type="button"
      className={cls}
      onClick={() => {
        void haptic("light");
        onClick?.();
      }}
    >
      {inner}
    </button>
  );
}
