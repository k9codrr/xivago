"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  ChevronRight,
  Crown,
  Eye,
  Globe,
  Lock,
  MapPin,
  Menu,
  Pencil,
  Plus,
  QrCode,
  Settings,
  Share2,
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
import { CommunityHighlights, ProfileContentTabs } from "@/components/profile/profile-content";
import { profileTabsFor } from "@/components/profile/profile-tabs";
import { TrustCard, type TrustSummary } from "@/components/profile/trust-badges";
import { profileLink } from "@/lib/qr-scenes";
import { savedScene } from "@/components/explore/qr-theme";
import { PromoSlot } from "@/components/promos/promo-slot";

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
  /** ID check passed (shown as a verified tick). */
  isVerified: boolean;
  trust: TrustSummary;
}

function compact(n: number) {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}K`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

/**
 * The signed-in user's own profile: identity (photo, name, handle, headline,
 * bio, place and link), a stats strip, the trust card (rating, tier medals,
 * badges), Edit / Share / Privacy, joined communities, then the content tabs:
 * Posts, Offers, Requests, Reposts, Responses.
 */
export function OwnProfile({ user }: { user: OwnProfileData }) {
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
    const url = profileLink(window.location.origin, user.id, savedScene());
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

  return (
    <main className="min-h-dvh bg-[#0b0b0d] pb-32 text-white light:bg-neutral-50 light:text-neutral-900">
      {/* ── Top bar ── */}
      <header
        className="flex h-14 items-center gap-2 pl-3 pr-2"
        style={{ marginTop: "env(safe-area-inset-top)" }}
      >
        <button
          type="button"
          onClick={() => {
            void haptic("light");
            setPrivacyOpen(true);
          }}
          className="flex min-w-0 flex-1 items-center gap-1.5 px-1 text-left"
          aria-label="Profile privacy"
        >
          {privacy.isPrivate && <Lock className="h-4 w-4 shrink-0 text-white/60 light:text-black/50" strokeWidth={2.4} />}
          <span className="truncate text-[17px] font-semibold tracking-tight">{handle}</span>
        </button>
        <TopIcon
          label="My QR code"
          onClick={() => {
            void haptic("light");
            setQrOpen(true);
          }}
        >
          <QrCode className="h-[19px] w-[19px]" />
        </TopIcon>
        <TopIcon
          label="Menu"
          onClick={() => {
            void haptic("light");
            setMenuOpen(true);
          }}
        >
          <Menu className="h-[19px] w-[19px]" />
        </TopIcon>
      </header>

      {/* ── Identity ── */}
      <section className="flex items-center gap-4 px-4 pt-3">
        <Link href="/profile/edit" aria-label="Change photo" className="relative shrink-0 active:scale-[0.97] transition-transform">
          <span className="block rounded-full bg-[conic-gradient(from_200deg,#6366f1,#3b82f6,#10b981,#6366f1)] p-[2px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatar}
              alt={user.name}
              className="h-[76px] w-[76px] rounded-full border-[3px] border-[#0b0b0d] bg-neutral-800 object-cover light:border-neutral-50 light:bg-neutral-100"
            />
          </span>
          <span className="absolute bottom-0.5 right-0.5 grid h-6 w-6 place-items-center rounded-full bg-white text-black shadow-md ring-[3px] ring-[#0b0b0d] light:bg-neutral-900 light:text-white light:ring-neutral-50">
            <Pencil className="h-3 w-3" strokeWidth={2.6} />
          </span>
        </Link>

        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-[21px] font-bold leading-tight tracking-[-0.02em]">{user.name}</span>
            {user.isVerified && <BadgeCheck aria-label="ID verified" className="h-[18px] w-[18px] shrink-0 fill-sky-500 text-[#0b0b0d] light:text-white" />}
            {user.isPro && (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-400/15 px-1.5 py-[2px] text-[10.5px] font-bold tracking-wide text-amber-300 light:text-amber-700">
                <Crown className="h-3 w-3 fill-current" /> PRO
              </span>
            )}
          </p>
          <p className="mt-0.5 truncate text-[14px] text-white/55 light:text-black/50">
            {user.username ? `@${user.username}` : null}
            {user.username && user.companyName ? " · " : null}
            {user.companyName}
          </p>
          {user.headline ? (
            <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-snug text-white/80 light:text-black/75">{user.headline}</p>
          ) : (
            <Link href="/profile/edit" className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-medium text-brand-400 light:text-brand-600">
              <Plus className="h-3.5 w-3.5" /> Add a headline
            </Link>
          )}
        </div>
      </section>

      {/* ── Bio + place / link ── */}
      {(user.bio || user.location || website) && (
        <section className="px-4 pt-3.5">
          {user.bio && <p className="whitespace-pre-line text-[15px] leading-snug text-white/90 light:text-neutral-800">{user.bio}</p>}
          {(user.location || website) && (
            <p className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-white/55 light:text-black/50", user.bio && "mt-2")}>
              {user.location && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{user.location}</span>
                </span>
              )}
              {website && (
                <a
                  href={user.website!}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex min-w-0 items-center gap-1 font-medium text-brand-400 light:text-brand-600"
                >
                  <Globe className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{website}</span>
                </a>
              )}
            </p>
          )}
        </section>
      )}

      {/* ── Stats strip ── */}
      <section className="px-4 pt-4">
        <div className="grid grid-cols-3 divide-x divide-white/[0.07] rounded-[18px] bg-white/[0.04] py-3 ring-1 ring-inset ring-white/[0.07] light:divide-black/[0.06] light:bg-white light:shadow-[0_1px_2px_rgb(0_0_0/0.04)] light:ring-black/[0.05]">
          <Stat value={user.postCount} label={user.postCount === 1 ? "Post" : "Posts"} />
          <Stat value={user.followerCount} label={user.followerCount === 1 ? "Follower" : "Followers"} href={`/u/${user.id}/followers`} />
          <Stat value={user.followingCount} label="Following" href={`/u/${user.id}/following`} />
        </div>
      </section>

      {/* ── Rating, tier medals, badges ── */}
      <section className="px-4 pt-2.5">
        <TrustCard trust={user.trust} />
      </section>

      {/* ── Actions ── */}
      <section className="flex gap-2 px-4 pt-4">
        <Link
          href="/profile/edit"
          onClick={() => void haptic("light")}
          className="flex h-10 min-w-0 flex-1 basis-0 items-center justify-center gap-1.5 rounded-xl bg-white text-[14px] font-semibold text-black transition active:scale-[0.97] light:bg-neutral-900 light:text-white"
        >
          <Pencil className="h-4 w-4" strokeWidth={2.4} /> Edit profile
        </Link>
        <button
          type="button"
          onClick={share}
          className="flex h-10 min-w-0 flex-1 basis-0 items-center justify-center gap-1.5 rounded-xl bg-white/[0.1] text-[14px] font-semibold text-white transition active:scale-[0.97] active:bg-white/20 light:bg-black/[0.06] light:text-neutral-900 light:active:bg-black/[0.1]"
        >
          <Share2 className="h-4 w-4" strokeWidth={2.4} /> Share
        </button>
        <Link
          href={`/u/${user.id}?view=public`}
          onClick={() => void haptic("light")}
          aria-label="View your public profile"
          title="View as others see it"
          className="grid h-10 w-11 shrink-0 place-items-center rounded-xl bg-white/[0.1] text-white transition active:scale-[0.94] light:bg-black/[0.06] light:text-neutral-900"
        >
          <Eye className="h-[18px] w-[18px]" />
        </Link>
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => {
            void haptic("light");
            setPrivacyOpen(true);
          }}
          aria-label="Profile privacy"
          className={cn(
            "grid h-10 w-11 shrink-0 place-items-center rounded-xl transition-colors",
            privacy.isPrivate ? "bg-white text-black light:bg-neutral-900 light:text-white" : "bg-white/[0.1] text-white light:bg-black/[0.06] light:text-neutral-900",
          )}
        >
          <Lock className="h-[18px] w-[18px]" />
        </motion.button>
      </section>

      <PromoSlot placement="profile_top" className="mt-5" />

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
          <div className="mt-2 overflow-hidden rounded-2xl bg-white/[0.06] [&_button]:h-12 [&_button]:rounded-none [&_button]:text-[16px] [&_button]:font-medium [&_button]:text-red-400 [&_button:hover]:bg-red-500/10 light:bg-black/[0.04]">
            <SignOutButton />
          </div>
        </nav>
      </GlassSheet>
    </main>
  );
}

function TopIcon({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.07] transition active:scale-90 light:bg-black/[0.05]"
    >
      {children}
    </button>
  );
}

function Stat({ value, label, href }: { value: number; label: string; href?: string }) {
  const body = (
    <>
      <span className="block text-[18px] font-bold leading-tight tabular-nums tracking-[-0.02em]">{compact(value)}</span>
      <span className="mt-0.5 block text-[12px] leading-tight text-white/55 light:text-black/50">{label}</span>
    </>
  );
  return href ? (
    <Link href={href} className="min-w-0 text-center active:opacity-60">
      {body}
    </Link>
  ) : (
    <div className="min-w-0 text-center">{body}</div>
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
      <Icon className="h-[22px] w-[22px] shrink-0 text-white/85 light:text-black/85" strokeWidth={1.8} />
      <span className="flex-1 text-[16px] font-medium">{label}</span>
      {detail && <span className="text-[13px] text-white/45 light:text-black/45">{detail}</span>}
      <ChevronRight className="h-4 w-4 text-white/30 light:text-black/30" />
    </>
  );
  const cls = "flex w-full items-center gap-3.5 rounded-2xl px-3 py-3.5 text-left active:bg-white/[0.08] light:active:bg-black/5";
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
