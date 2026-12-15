"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { useUnreadNotifications } from "@/lib/use-unread-notifications";
import {
  Bell,
  Bookmark,
  Coins,
  Crown,
  FileText,
  Hand,
  HelpCircle,
  LogOut,
  Wallet,
  Settings,
  Users,
  X,
  Sparkles,
  MessageSquareText,
  Ticket,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { forgetPushTokenOnSignOut } from "@/lib/push-client";
import { useHaptic } from "@/components/ui/haptic";
import { ThemeToggle } from "./theme-toggle";
import { AddCreditsModal } from "@/components/add-credits-modal";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
} from "@/components/ui/sidebar";

const PANEL_SPRING = { type: "spring", stiffness: 380, damping: 34, mass: 0.9 } as const;

export interface SideMenuUser {
  name: string;
  handle: string; // e.g. "kanishkb018" (no @)
  avatarUrl: string | null;
  followingCount: number;
  followerCount: number;
  isPro: boolean;
}

/* ── Avatar trigger that opens the side menu ── */
export function MenuButton({
  open,
  onClick,
  avatarUrl,
  name,
  unreadCount = 0,
  className,
}: {
  open: boolean;
  onClick: () => void;
  avatarUrl: string | null;
  name: string;
  unreadCount?: number;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      aria-label={
        open ? "Close menu" : unreadCount > 0 ? `Open menu, ${unreadCount} unread notifications` : "Open menu"
      }
      aria-expanded={open}
      data-no-haptic // the menu fires its own open/close haptics
      onClick={onClick}
      whileTap={{ scale: 0.92 }}
      className={cn(
        "relative flex h-10 w-10 items-center justify-center rounded-full transition-opacity hover:opacity-85",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={avatarUrl ?? "/icons/avatar-placeholder.svg"}
        alt={name}
        className="h-8 w-8 rounded-full bg-neutral-200 object-cover dark:bg-neutral-800"
      />
      {unreadCount > 0 && !open && <UnreadBadge count={unreadCount} className="absolute -right-1.5 -top-1.5" />}
    </motion.button>
  );
}

/* Red unread-count pill, shared by the avatar trigger and the Notifications row */
function UnreadBadge({ count, className }: { count: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-black bg-[#FF3B30] light:border-white px-[4px] text-[10px] font-bold leading-none text-white tabular-nums",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/* ── Menu items config, in groups ── */
type MenuItem = { href: string; label: string; icon: typeof Bell; hint?: string };

const ACTIVITY_ITEMS: MenuItem[] = [
  { href: "/activity", label: "Notifications", icon: Bell },
  { href: "/bookmarks", label: "Saved", icon: Bookmark },
  // Spots you took on other people's posts (the page is titled "My responses")
  { href: "/explore/buy", label: "My responses", icon: Ticket },
  // People who tapped "Show interest" on your offers
  { href: "/interests", label: "Interested people", icon: Hand },
];

// The assistant's entry shows only when its public flag is on; the server checks its own flag too.
if (process.env.NEXT_PUBLIC_CONCIERGE_ENABLED === "true") {
  ACTIVITY_ITEMS.unshift({ href: "/assistant", label: "Ask xivago", icon: MessageSquareText });
}

const MONEY_ITEMS: MenuItem[] = [
  { href: "/credits", label: "Wallet", icon: Wallet },
  { href: "/featured", label: "Feature a post", icon: Sparkles },
  { href: "/invoices", label: "Invoices", icon: FileText },
];

const FOOTER_ITEMS: MenuItem[] = [
  { href: "/settings", label: "Settings and privacy", icon: Settings },
  { href: "/guide", label: "How xivago works", icon: HelpCircle },
];

const MAX_JOINED_COMMUNITIES = 5;

/* Dusk palette: the menu reads as part of the same night-out look in dark mode. */
const PANEL_BG = "bg-white dark:bg-[#17161B]";
const GROUP = "overflow-hidden rounded-[18px] bg-neutral-100/80 dark:bg-[#232129]";
const ROW =
  "h-auto gap-3 rounded-none px-3 py-2.5 text-[15.5px] font-medium tracking-[-0.01em] text-neutral-900 transition-colors [&_svg]:size-[18px] hover:bg-black/[0.04] hover:text-neutral-900 active:bg-black/[0.06] active:text-neutral-900 dark:text-neutral-100 dark:hover:bg-white/[0.05] dark:hover:text-neutral-100 dark:active:bg-white/[0.08] dark:active:text-neutral-100";
const ICON_TILE =
  "grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-white text-neutral-700 shadow-[0_1px_2px_rgb(0_0_0/0.06)] dark:bg-white/[0.07] dark:text-[#CBBEFF] dark:shadow-none";

interface JoinedCommunity {
  id: string;
  name: string;
  coverImage: string | null;
}

export function SideMenu({ user }: { user: SideMenuUser }) {
  const [open, setOpen] = React.useState(false);
  const [showCreditsModal, setShowCreditsModal] = React.useState(false);
  const [joinedCommunities, setJoinedCommunities] = React.useState<JoinedCommunity[]>([]);
  const [mounted, setMounted] = React.useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const unreadCount = useUnreadNotifications();

  React.useEffect(() => setMounted(true), []);

  // Refetched on every open, so a community joined a moment ago shows up
  React.useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    fetch(`/api/communities?mine=1&limit=${MAX_JOINED_COMMUNITIES}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : { communities: [] }))
      .then((data) => setJoinedCommunities(data.communities))
      .catch(() => {});
    return () => controller.abort();
  }, [open]);

  // Lock body scroll while the drawer is open, and slide the app over to make
  // room for the panel (push-style: the page moves right instead of being covered;
  // see [data-side-menu-push] in globals.css).
  React.useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (open) document.documentElement.setAttribute("data-side-menu-open", "");
    else document.documentElement.removeAttribute("data-side-menu-open");
    return () => {
      document.body.style.overflow = "";
      document.documentElement.removeAttribute("data-side-menu-open");
    };
  }, [open]);

  const tap = useHaptic("light");
  const openTap = useHaptic("medium");

  const close = React.useCallback(() => {
    tap();
    setOpen(false);
  }, [tap]);

  // Close on Escape
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const [signingOut, setSigningOut] = React.useState(false);

  async function handleLogout() {
    if (signingOut) return;
    tap();
    setSigningOut(true);
    try {
      // Unlink this device's push token while the session still exists.
      await forgetPushTokenOnSignOut().catch(() => {});
    } finally {
      setOpen(false);
      await signOut({ callbackUrl: "/login" });
    }
  }

  function closeAndNavigate(href: string) {
    tap();
    setOpen(false);
    router.push(href);
  }

  const drawer = (
    <AnimatePresence>
      {open && (
        <>
          {/* Scrim over the slice of the app that stays visible on the right.
              Light dim only: the page is still there, just pushed aside. */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={close}
            data-app-sheet=""
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0}
            onDragEnd={(_, info) => {
              if (info.offset.x < -30 || info.velocity.x < -300) close();
            }}
            className="fixed inset-y-0 right-0 !z-[9999] bg-black/30"
            style={{ left: "var(--side-menu-w)" }}
          />

          {/* Panel: 80% of the screen width; swipe left to close */}
          <motion.aside
            key="panel"
            role="dialog"
            aria-label="Menu"
            data-app-sheet="" // keeps the tab-swipe gesture off the panel
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={PANEL_SPRING}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0.6, right: 0 }}
            dragMomentum={false}
            onDragEnd={(_, info) => {
              if (info.offset.x < -70 || info.velocity.x < -400) close();
            }}
            className={cn("fixed inset-y-0 left-0 !z-[9999] flex flex-col border-r border-black/5 shadow-[8px_0_40px_rgba(0,0,0,0.35)] dark:border-white/[0.06]", PANEL_BG)}
            style={{ width: "var(--side-menu-w)", touchAction: "pan-y" }}
          >
            <SidebarProvider open={open} onOpenChange={setOpen} className="!min-h-0 h-full">
              {/* `none` renders the sidebar in place; this panel supplies the slide-in and backdrop on every screen size */}
              <Sidebar collapsible="none" className="h-full w-full bg-transparent text-inherit">
                {/* ── Top bar ── */}
                <SidebarHeader className="flex-row items-center justify-between gap-0 px-4 pb-0 pt-[max(env(safe-area-inset-top),1rem)]">
                  <span className="text-[13px] font-medium text-neutral-500">Menu</span>
                  <div className="flex items-center gap-1.5">
                    <ThemeToggle />
                    <button
                      type="button"
                      aria-label="Close menu"
                      onClick={close}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-black/[0.05] transition-colors hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12]"
                    >
                      <X className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                </SidebarHeader>

                <SidebarContent className="no-scrollbar mt-3 gap-0 px-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
                  {/* ── Account card: Dusk violet ── */}
                  <section
                    className="relative overflow-hidden rounded-[22px] p-4 text-white"
                    style={{ background: "linear-gradient(155deg, #2A1470 0%, #3B1D96 45%, #5B45E8 100%)" }}
                  >
                    <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[#8E7CF0]/30 blur-2xl" />
                    <div className="relative flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={user.avatarUrl ?? "/icons/avatar-placeholder.svg"}
                        alt=""
                        className="h-12 w-12 shrink-0 rounded-full bg-white/20 object-cover ring-2 ring-white/25"
                      />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 truncate text-[17px] font-semibold leading-6 tracking-[-0.01em]">
                          <span className="truncate">{user.name}</span>
                          {user.isPro && <Crown className="h-4 w-4 shrink-0 fill-amber-300 text-amber-300" />}
                        </p>
                        <p className="truncate text-[13px] text-white/70">@{user.handle}</p>
                      </div>
                    </div>
                    <div className="relative mt-4 flex items-center justify-between gap-3">
                      <p className="flex gap-4 text-[13px] text-white/70">
                        <span>
                          <span className="font-semibold text-white tabular-nums">{user.followingCount}</span> following
                        </span>
                        <span>
                          <span className="font-semibold text-white tabular-nums">{user.followerCount}</span>{" "}
                          {user.followerCount === 1 ? "follower" : "followers"}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          setShowCreditsModal(true);
                        }}
                        className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#2A1470] transition active:scale-95"
                      >
                        <Coins className="h-3.5 w-3.5" />
                        Top up
                      </button>
                    </div>
                  </section>

                  <MenuGroup title="Activity">
                    {ACTIVITY_ITEMS.map((item) => (
                      <MenuRow
                        key={item.href}
                        item={item}
                        active={pathname === item.href}
                        onSelect={closeAndNavigate}
                        trailing={
                          item.href === "/activity" && unreadCount > 0 ? (
                            <UnreadBadge count={unreadCount} className="ml-auto h-[20px] min-w-[20px] border-0 text-[11px]" />
                          ) : null
                        }
                      />
                    ))}
                  </MenuGroup>

                  <MenuGroup title="Communities">
                    <SidebarMenuItem>
                      <MenuRow
                        item={{ href: "/communities", label: "All communities", icon: Users }}
                        active={pathname === "/communities"}
                        onSelect={closeAndNavigate}
                        bare
                      />
                      {joinedCommunities.length > 0 && (
                        <SidebarMenuSub className="ml-7 mr-2 gap-0.5 border-neutral-200 py-1 dark:border-neutral-800">
                          {joinedCommunities.map((community) => (
                            <SidebarMenuSubItem key={community.id}>
                              <SidebarMenuSubButton
                                asChild
                                className="h-9 gap-2.5 rounded-full text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 active:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900 dark:hover:text-neutral-100 dark:active:bg-neutral-900"
                              >
                                <Link
                                  href={`/communities/${community.id}`}
                                  onClick={() => {
                                    tap();
                                    setOpen(false);
                                  }}
                                >
                                  {community.coverImage ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={community.coverImage} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover" />
                                  ) : (
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-[11px] font-bold dark:bg-neutral-800">
                                      {community.name.charAt(0).toUpperCase()}
                                    </span>
                                  )}
                                  <span className="text-sm font-medium">{community.name}</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          ))}
                        </SidebarMenuSub>
                      )}
                    </SidebarMenuItem>
                  </MenuGroup>

                  <MenuGroup title="Money">
                    {MONEY_ITEMS.map((item) => (
                      <MenuRow key={item.href} item={item} active={pathname === item.href} onSelect={closeAndNavigate} />
                    ))}
                  </MenuGroup>

                  <MenuGroup>
                    {FOOTER_ITEMS.map((item) => (
                      <MenuRow key={item.href} item={item} active={pathname === item.href} onSelect={closeAndNavigate} />
                    ))}
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => void handleLogout()}
                        disabled={signingOut}
                        className={cn(ROW, "text-red-500 hover:text-red-500 active:text-red-500 dark:text-red-400 dark:hover:text-red-400 dark:active:text-red-400")}
                      >
                        <span className={cn(ICON_TILE, "text-red-500 dark:text-red-400")}>
                          <LogOut strokeWidth={2} />
                        </span>
                        <span>{signingOut ? "Logging out…" : "Log out"}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </MenuGroup>
                </SidebarContent>
              </Sidebar>
            </SidebarProvider>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );

  return (
    <>
      {/* Trigger — user avatar */}
      <MenuButton
        open={open}
        onClick={() => {
          if (open) close();
          else {
            openTap();
            setOpen(true);
          }
        }}
        avatarUrl={user.avatarUrl}
        name={user.name}
        unreadCount={unreadCount}
      />

      {/* On <body>: the header's backdrop-filter would otherwise trap this fixed panel inside it */}
      {mounted && createPortal(drawer, document.body)}
      <AddCreditsModal
        open={showCreditsModal}
        onClose={() => setShowCreditsModal(false)}
      />
    </>
  );
}

/* A titled group of rows on one rounded surface. */
function MenuGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      {title && <h2 className="mb-1.5 px-3 text-[12.5px] font-medium text-neutral-500">{title}</h2>}
      <SidebarMenu className={cn(GROUP, "gap-0")}>{children}</SidebarMenu>
    </section>
  );
}

function MenuRow({
  item,
  active,
  onSelect,
  trailing,
  bare,
}: {
  item: MenuItem;
  active: boolean;
  onSelect: (href: string) => void;
  trailing?: React.ReactNode;
  /** Already inside a SidebarMenuItem (the communities row and its list). */
  bare?: boolean;
}) {
  const Icon = item.icon;
  const button = (
    <SidebarMenuButton
      onClick={() => onSelect(item.href)}
      isActive={active}
      className={cn(ROW, active && "bg-black/[0.05] dark:bg-white/[0.06]")}
    >
      <span className={ICON_TILE}>
        <Icon strokeWidth={2} />
      </span>
      <span>{item.label}</span>
      {trailing}
    </SidebarMenuButton>
  );
  return bare ? button : <SidebarMenuItem>{button}</SidebarMenuItem>;
}
