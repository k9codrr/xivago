// // import { notFound } from "next/navigation";
// // import Link from "next/link";
// // import type { Metadata } from "next";
// // import { Globe, MapPin } from "lucide-react";
// // import { getPublicProfileWithSocial } from "@/lib/profile";
// // import { getOptionalUser } from "@/lib/guards";
// // import { FollowButton } from "@/components/follow-button";
// // import { MessageButton } from "@/components/message-button";
// // import { ProfileTabs } from "@/components/profile-tabs";

// // interface PageProps {
// //   params: Promise<{ id: string }>;
// // }

// // export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
// //   const { id } = await params;
// //   const profile = await getPublicProfileWithSocial(id, null);
// //   if (!profile) return { title: "Profile not found" };
// //   return {
// //     title: profile.companyName ? `${profile.name} · ${profile.companyName}` : profile.name,
// //     description: profile.bio ?? undefined,
// //   };
// // }

// // const ROLE_LABEL: Record<string, string> = {
// //   VENDOR: "Vendor",
// //   BUSINESS: "Business",
// //   ADMIN: "SlotBook Team",
// // };

// // export default async function PublicProfilePage({ params }: PageProps) {
// //   const { id } = await params;
// //   const viewer = await getOptionalUser();
// //   const profile = await getPublicProfileWithSocial(id, viewer?.id ?? null);
// //   if (!profile) notFound();

// //   return (
// //     <main className="px-4 pt-6">
// //       <div className="card-shell mb-4 p-5 text-center">
// //         {/* eslint-disable-next-line @next/next/no-img-element */}
// //         <img
// //           src={profile.avatarUrl ?? "/icons/avatar-placeholder.svg"}
// //           alt={profile.name}
// //           className="mx-auto mb-3 h-20 w-20 rounded-full bg-neutral-100 object-cover"
// //         />
// //         <p className="text-lg font-semibold dark:text-neutral-100">{profile.name}</p>
// //         <span className="inline-block rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
// //           {ROLE_LABEL[profile.role] ?? profile.role}
// //         </span>

// //         {profile.companyName && (
// //           <div className="mt-3 flex items-center justify-center gap-2">
// //             {profile.companyLogo && (
// //               // eslint-disable-next-line @next/next/no-img-element
// //               <img src={profile.companyLogo} alt={profile.companyName} className="h-6 w-6 rounded object-cover" />
// //             )}
// //             <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{profile.companyName}</p>
// //           </div>
// //         )}

// //         {profile.bio && <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">{profile.bio}</p>}

// //         <div className="mt-4 flex flex-col items-center gap-1.5 text-sm text-neutral-500">
// //           {profile.location && (
// //             <span className="flex items-center gap-1.5">
// //               <MapPin className="h-4 w-4" /> {profile.location}
// //             </span>
// //           )}
// //           {profile.website && (
// //             <a
// //               href={profile.website}
// //               target="_blank"
// //               rel="noreferrer noopener"
// //               className="flex items-center gap-1.5 text-brand-600"
// //             >
// //               <Globe className="h-4 w-4" /> {profile.website.replace(/^https?:\/\//, "")}
// //             </a>
// //           )}
// //         </div>

// //         <div className="mt-4 flex justify-center gap-6">
// //           <Link href={`/u/${profile.id}/following`} className="text-center">
// //             <p className="text-base font-bold dark:text-neutral-100">{profile.followingCount}</p>
// //             <p className="text-xs text-neutral-400">Following</p>
// //           </Link>
// //           <Link href={`/u/${profile.id}/followers`} className="text-center">
// //             <p className="text-base font-bold dark:text-neutral-100">{profile.followerCount}</p>
// //             <p className="text-xs text-neutral-400">Followers</p>
// //           </Link>
// //         </div>

// //         {!profile.isViewerSelf && (
// //           <div className="mt-4 flex justify-center gap-2">
// //             <FollowButton userId={profile.id} initialFollowing={profile.isFollowedByViewer} />
// //             <MessageButton userId={profile.id} />
// //           </div>
// //         )}

// //         {profile.services.length > 0 && (
// //           <div className="mt-4 flex flex-wrap justify-center gap-1.5">
// //             {profile.services.map((s) => (
// //               <span
// //                 key={s}
// //                 className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
// //               >
// //                 {s}
// //               </span>
// //             ))}
// //           </div>
// //         )}
// //       </div>

// //       <ProfileTabs userId={profile.id} />

// //       <p className="py-4 text-center text-xs text-neutral-400">
// //         On SlotBook since{" "}
// //         {new Date(profile.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
// //       </p>
// //     </main>
// //   );
// // }

// import { notFound } from "next/navigation";
// import Link from "next/link";
// import type { Metadata } from "next";
// import { Briefcase, Calendar, Globe, MapPin } from "lucide-react";
// import { getPublicProfileWithSocial } from "@/lib/profile";
// import { getOptionalUser } from "@/lib/guards";
// import { FollowButton } from "@/components/follow-button";
// import { MessageButton } from "@/components/message-button";
// import { ProfileTabs } from "@/components/profile-tabs";

// interface PageProps {
//   params: Promise<{ id: string }>;
// }

// export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
//   const { id } = await params;
//   const profile = await getPublicProfileWithSocial(id, null);
//   if (!profile) return { title: "Profile not found" };
//   return {
//     title: profile.companyName ? `${profile.name} · ${profile.companyName}` : profile.name,
//     description: profile.bio ?? undefined,
//   };
// }

// const ROLE_LABEL: Record<string, string> = {
//   VENDOR: "Vendor",
//   BUSINESS: "Business",
//   ADMIN: "SlotBook Team",
// };

// export default async function PublicProfilePage({ params }: PageProps) {
//   const { id } = await params;
//   const viewer = await getOptionalUser();
//   const profile = await getPublicProfileWithSocial(id, viewer?.id ?? null);
//   if (!profile) notFound();

//   return (
//     <main className="pb-10">
//       {/* Banner — blurred avatar gives a "cover photo" feel until you add a real coverUrl field */}
//       <div className="relative h-32 w-full overflow-hidden ">
//         {profile.avatarUrl && (
//           // eslint-disable-next-line @next/next/no-img-element
//           <img
//             src={profile.avatarUrl}
//             alt=""
//             aria-hidden
//             className="h-full w-full object-cover opacity-80"
//           />
//         )}
//       </div>

//       <div className="px-4">
//         {/* Avatar overlapping banner + action buttons */}
//         <div className="flex items-end justify-between">
//           {/* eslint-disable-next-line @next/next/no-img-element */}
//           <img
//             src={profile.avatarUrl ?? "/icons/avatar-placeholder.svg"}
//             alt={profile.name}
//             className="-mt-10 z-50 h-20 w-20 rounded-full bg-neutral-100 object-cover ring-4 ring-white dark:bg-neutral-800 dark:ring-black"
//           />
//         </div>

//         {/* Name + role badge */}
//         <div className="mt-2.5">
//           <div className="flex items-center gap-1.5">
//             <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
//               {profile.name}
//             </h1>
//             <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
//               {ROLE_LABEL[profile.role] ?? profile.role}
//             </span>
//           </div>
//           {profile.companyName && (
//             <p className="mt-0.5 flex items-center gap-1.5 text-sm text-neutral-500 dark:text-neutral-400">
//               {profile.companyLogo && (
//                 // eslint-disable-next-line @next/next/no-img-element
//                 <img src={profile.companyLogo} alt="" className="h-4 w-4 rounded object-cover" />
//               )}
//               {profile.companyName}
//             </p>
//           )}
//         </div>

//         {/* Bio */}
//         {profile.bio && (
//           <p className="mt-2.5 whitespace-pre-wrap text-[15px] leading-6 text-neutral-900 dark:text-neutral-100">
//             {profile.bio}
//           </p>
//         )}

//         {/* Meta row — industry / location / website / joined */}
//         <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-500 dark:text-neutral-400">
//           {profile.companyName && (
//             <span className="flex items-center gap-1.5">
//               <Briefcase className="h-4 w-4" /> {profile.companyName}
//             </span>
//           )}
//           {profile.location && (
//             <span className="flex items-center gap-1.5">
//               <MapPin className="h-4 w-4" /> {profile.location}
//             </span>
//           )}
//           {profile.website && (
//             <a
//               href={profile.website}
//               target="_blank"
//               rel="noreferrer noopener"
//               className="flex items-center gap-1.5 text-brand-600 hover:underline"
//             >
//               <Globe className="h-4 w-4" /> {profile.website.replace(/^https?:\/\//, "")}
//             </a>
//           )}
//           <span className="flex items-center gap-1.5">
//             <Calendar className="h-4 w-4" />
//             <span>
//               Joined{" "}
//               {new Date(profile.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
//             </span>
//           </span>
//         </div>

//         {/* Following / Followers — inline X-style */}
//         <div className="mt-3 flex gap-5 text-sm">
//           <Link href={`/u/${profile.id}/following`} className="hover:underline">
//             <span className="font-bold text-neutral-900 dark:text-neutral-50">{profile.followingCount}</span>{" "}
//             <span className="text-neutral-500 dark:text-neutral-400">Following</span>
//           </Link>
//           <Link href={`/u/${profile.id}/followers`} className="hover:underline">
//             <span className="font-bold text-neutral-900 dark:text-neutral-50">{profile.followerCount}</span>{" "}
//             <span className="text-neutral-500 dark:text-neutral-400">Followers</span>
//           </Link>
//         </div>

//         {/* Services */}
//         {profile.services.length > 0 && (
//           <div className="mt-3 flex flex-wrap gap-1.5">
//             {profile.services.map((s) => (
//               <span
//                 key={s}
//                 className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
//               >
//                 {s}
//               </span>
//             ))}
//           </div>
//         )}
//       </div>
//       <div className="w-full flex justify-center items-center mt-2 px-5">
//         {!profile.isViewerSelf && (
//           <div className="flex gap-2 w-full">
//             <MessageButton userId={profile.id} />
//             <FollowButton userId={profile.id} initialFollowing={profile.isFollowedByViewer} />
//           </div>
//         )}
//       </div>
//       {/* Tabs + content */}
//       <div className="mt-1">
//         <ProfileTabs userId={profile.id} />
//       </div>
//     </main>
//   );
// }

import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Calendar, Eye, Globe, Heart, Lock, MapPin } from "lucide-react";
import { getPublicProfileWithSocial } from "@/lib/profile";
import { getOptionalUser } from "@/lib/guards";
import { FollowButton } from "@/components/follow-button";
import { MessageButton } from "@/components/message-button";
import { MaskedBio } from "@/components/profile-bio";
import { CommunityHighlights, ProfileContentTabs } from "@/components/profile/profile-content";
import { profileTabsFor } from "@/components/profile/profile-tabs";
import { getProfileVisibility } from "@/lib/profile-privacy-server";
import { SuggestedUsers } from "@/components/suggested-users";
import { ProfileBackButton, ProfileShareButton, ProfileQrButton } from "@/components/profile-top-actions";
import { ProfileMoreButton, UnblockButton } from "@/components/profile-safety-actions";
import { prisma, getUserRatingSummary } from "@/lib/db";
import { getUserTrust } from "@/lib/trust";
import { FinePrint } from "@/components/ui/fine-print";
import { DISCLAIMERS } from "@/lib/disclaimers";
import type { OnboardingExtras } from "@/lib/onboarding";
import { tierFor, type TrustRoleCode } from "@/lib/trust-labels";
import { TrustCard } from "@/components/profile/trust-badges";
import { publicEnv } from "@/lib/env";
import { SCENE_PARAM, sceneHero } from "@/lib/qr-scenes";
import { profileScene } from "@/lib/qr-scene-owner";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const profile = await getPublicProfileWithSocial(id, null);
  if (!profile) return { title: "Profile not found" };
  const title = profile.companyName ? `${profile.name} · ${profile.companyName}` : profile.name;
  const description = profile.bio?.split("\n")[0] ?? "See their profile on xivago.";
  // Link previews (WhatsApp, iMessage, ...) wear a QR theme like a payment QR: the one in
  // the link, else the owner's own, so a link shared by anyone still shows their card.
  const scene = await profileScene(profile.id, query[SCENE_PARAM]);
  const base = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const image = `${base}/u/${profile.id}/preview${scene ? `?${SCENE_PARAM}=${scene.id}` : ""}`;
  return {
    title,
    description,
    openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

const ROLE_LABEL: Record<string, string> = {
  VENDOR: "Provider",
  BUSINESS: "Business",
  ADMIN: "Official xivago account",
};

export default async function PublicProfilePage({ params, searchParams }: PageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  // Opened from a themed QR or shared link: dress the hero in that scene, else the owner's own.
  const scene = await profileScene(id, query[SCENE_PARAM]);
  const signedIn = await getOptionalUser();
  // ?view=public on your own profile: render it exactly as a signed-out visitor sees it.
  const wantsPublic = query.view === "public" && signedIn != null;
  let profile = await getPublicProfileWithSocial(id, wantsPublic ? null : signedIn?.id ?? null);
  if (!profile) notFound();
  const asVisitor = wantsPublic && profile.id === signedIn!.id;
  if (wantsPublic && !asVisitor) {
    // Someone else's profile: ?view=public means nothing there.
    profile = await getPublicProfileWithSocial(id, signedIn!.id);
    if (!profile) notFound();
  }
  const viewer = asVisitor ? null : signedIn;

  // Blocking (Apple 1.2 / Google Play UGC): someone who blocked you is hidden
  // from you entirely; someone you blocked shows only an Unblock panel.
  const blocks =
    viewer && !profile.isViewerSelf
      ? await prisma.userBlock.findMany({
          where: {
            OR: [
              { blockerId: viewer.id, blockedId: profile.id },
              { blockerId: profile.id, blockedId: viewer.id },
            ],
          },
          select: { blockerId: true },
        })
      : [];
  if (blocks.some((b) => b.blockerId === profile.id)) notFound();
  const blockedByViewer = blocks.length > 0;

  const [ratingSummary, vendorRatings, seekerRatings, trust, recentRatings, visibility, account] = await Promise.all([
    getUserRatingSummary(prisma, profile.id),
    getUserRatingSummary(prisma, profile.id, "SEEKER_TO_VENDOR"),
    getUserRatingSummary(prisma, profile.id, "VENDOR_TO_SEEKER"),
    getUserTrust(profile.id),
    prisma.rating.findMany({
      where: { ratedUserId: profile.id, comment: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { id: true, comment: true, createdAt: true, rater: { select: { name: true, avatarUrl: true } } },
    }),
    getProfileVisibility(profile.id, viewer),
    prisma.user.findUnique({ where: { id: profile.id }, select: { isVerified: true, onboarding: true } }),
  ]);
  const isVerified = account?.isVerified ?? false;
  // Credentials the provider typed in onboarding (P2/P3). Shown as self-declared.
  const extras = (account?.onboarding ?? {}) as unknown as OnboardingExtras;
  const credentials = [
    extras.licenceNumber ? { label: "Registration / licence", value: extras.licenceNumber } : null,
    extras.experience ? { label: "Experience", value: `${extras.experience} yrs` } : null,
  ].filter((c): c is { label: string; value: string } => c !== null);
  // Owner's privacy choices (lib/profile-privacy.ts). A private profile shows only
  // the name, photo and follow/message buttons to everyone else.
  const vis = visibility!;
  const isLocked = vis.isPrivate && !profile.isViewerSelf && !viewer?.isAdmin;
  const tabs = profileTabsFor(vis, profile.isViewerSelf, false);
  // Live per-role ratings next to each role's (monthly) tier.
  const roleRows = (
    [
      ["VENDOR", vendorRatings],
      ["SEEKER", seekerRatings],
    ] as const
  ).filter(([role, r]) => r.ratingCount > 0 || tierFor(trust.tiers, role as TrustRoleCode) !== "NEW");

  return (
    <main className="dark min-h-dvh bg-[#0a0a0a] pb-24 text-white light:bg-neutral-50 light:text-neutral-900">
      {asVisitor && (
        <div className="fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+5.5rem)] z-50 flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-full bg-neutral-900/90 py-2 pl-4 pr-2 text-[13px] text-white shadow-[0_10px_30px_rgb(0_0_0/0.45)] ring-1 ring-white/10 backdrop-blur-xl light:bg-white/90 light:text-neutral-900 light:ring-black/10">
            <Eye className="h-4 w-4 shrink-0 opacity-70" />
            <span>This is how others see your profile</span>
            <Link href="/profile" className="rounded-full bg-white px-3 py-1.5 text-[12.5px] font-semibold text-black light:bg-neutral-900 light:text-white">
              Done
            </Link>
          </div>
        </div>
      )}
      {/* ── HERO ── */}
      <div className="relative h-[56dvh] min-h-[430px] w-full overflow-hidden">
        {scene ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sceneHero(scene)} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        ) : profile.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.avatarUrl}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full scale-125 object-cover opacity-95"
          />
        ) : (
          <div className="absolute inset-0 bg-neutral-900 light:bg-white" />
        )}
        {/* scrim: darker top for the floating bar, fades to app background at bottom */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/15 to-[#0a0a0a]" />

        {/* floating top bar: back · centered name · heart + more */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-center px-4 pt-[max(env(safe-area-inset-top),1rem)]">
          <ProfileBackButton />
          <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5">
            <span className="max-w-[200px] truncate text-base font-semibold text-white light:text-neutral-900">
              {profile.name}
            </span>
            {isVerified && (
              <span aria-label="ID verified" className="grid h-4 w-4 place-items-center rounded-full bg-mint text-[9px] font-black text-white">
                ✓
              </span>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {(profile.isViewerSelf || (!isLocked && vis.showFollowCounts)) && (
            <Link
              href={`/u/${profile.id}/followers`}
              aria-label="Followers"
              className="grid h-10 w-10 place-items-center rounded-full bg-black/40 text-white backdrop-blur transition active:scale-95"
            >
              <Heart className="h-5 w-5" />
            </Link>
            )}
            {profile.isViewerSelf && <ProfileQrButton userId={profile.id} name={profile.name} />}
            {profile.isViewerSelf || asVisitor ? (
              <ProfileShareButton selfId={profile.isViewerSelf ? profile.id : undefined} />
            ) : (
              <ProfileMoreButton userId={profile.id} name={profile.name} signedIn={Boolean(signedIn)} initialBlocked={blockedByViewer} />
            )}
          </div>
        </div>

        {/* hero bottom content */}
        <div className="absolute inset-x-0 bottom-0 z-10 p-5 pb-7">
          {scene && (
            // The scene replaces the blown-up photo, so the face moves here.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatarUrl ?? "/icons/avatar-placeholder.svg"}
              alt=""
              aria-hidden
              className="mb-3 h-20 w-20 rounded-full object-cover shadow-[0_10px_30px_rgba(0,0,0,0.5)] ring-2 ring-white/80"
            />
          )}
          <h1 className="text-4xl font-bold tracking-tight text-white light:text-neutral-900">{profile.name}</h1>
          {profile.username && <p className="mt-0.5 text-[15px] text-neutral-400 light:text-neutral-500">@{profile.username}</p>}
          <p className="mt-1.5 max-w-xs text-[15px] leading-5 text-neutral-300 light:text-neutral-700">
            {profile.companyName ?? ROLE_LABEL[profile.role] ?? profile.role}
            {profile.bio && !isLocked ? ` · ${profile.bio.split("\n")[0]}` : ""}
          </p>

          {/* stats (the owner can hide follower counts) */}
          {isLocked ? (
            <p className="mt-4 flex items-center gap-1.5 text-[14px] text-neutral-300 light:text-neutral-700">
              <Lock className="h-4 w-4" /> Private profile
            </p>
          ) : vis.showFollowCounts && (
          <div className="mt-4 w-full flex justify-between items-center px-4 text-[15px]">
            <span className="font-bold text-white light:text-neutral-900">{profile.followingCount} <span className="font-normal text-neutral-400 light:text-neutral-500">following</span></span>
            <span className="font-bold text-white light:text-neutral-900">{profile.followerCount} <span className="font-normal text-neutral-400 light:text-neutral-500">{profile.followerCount === 1 ? "follower" : "followers"}</span></span>
            <span className="font-bold text-white light:text-neutral-900">{profile.services.length} <span className="font-normal text-neutral-400 light:text-neutral-500">{profile.services.length === 1 ? "offer" : "offers"}</span></span>
          </div>
          )}

          {/* CTAs: white pill + plain text, like the image */}
          {!profile.isViewerSelf && !blockedByViewer && (
            <div className="mt-5 flex justify-center items-center gap-5">
              <MessageButton userId={profile.id} />
              <FollowButton userId={profile.id} initialFollowing={profile.isFollowedByViewer} />
            </div>
          )}
        </div>
      </div>

      {isVerified && !profile.isViewerSelf && (
        <FinePrint d={DISCLAIMERS.idVerified} className="relative z-20 -mt-3 px-5 text-center" inset={false} />
      )}

      {/* ── people to follow, right under the header (like Instagram) ── */}
      <div className="relative z-20 mt-2 px-5">
        <SuggestedUsers profileId={profile.id} />
      </div>

      {blockedByViewer ? (
        <div className="mx-5 mt-6 flex flex-col items-center rounded-3xl border border-white/[0.06] bg-neutral-950/60 px-6 py-10 text-center light:border-black/[0.06] light:bg-neutral-50/60">
          <span className="grid h-16 w-16 place-items-center rounded-full border-2 border-white/80 light:border-black/20">
            <Lock className="h-7 w-7 text-white light:text-neutral-900" strokeWidth={1.6} />
          </span>
          <p className="mt-4 text-[17px] font-semibold text-white light:text-neutral-900">You blocked this account</p>
          <p className="mt-1 text-[14px] text-neutral-400 light:text-neutral-500">
            {profile.name} can&apos;t message you, and their posts are hidden from you.
          </p>
          <UnblockButton userId={profile.id} />
        </div>
      ) : isLocked ? (
        <div className="mx-5 mt-6 flex flex-col items-center rounded-3xl border border-white/[0.06] bg-neutral-950/60 px-6 py-10 text-center light:border-black/[0.06] light:bg-neutral-50/60">
          <span className="grid h-16 w-16 place-items-center rounded-full border-2 border-white/80 light:border-black/20">
            <Lock className="h-7 w-7 text-white light:text-neutral-900" strokeWidth={1.6} />
          </span>
          <p className="mt-4 text-[17px] font-semibold text-white light:text-neutral-900">This profile is private</p>
          <p className="mt-1 text-[14px] text-neutral-400 light:text-neutral-500">
            {profile.name} has chosen not to show their posts, offers or activity.
          </p>
        </div>
      ) : (
        <>
          {/* About + services */}
          {(profile.bio || profile.services.length > 0) && (
            <div className="relative z-20 mt-4 space-y-5 px-5">
              {profile.bio && (
                <section>
                  <h2 className="text-lg font-bold text-white light:text-neutral-900">About</h2>
                  <MaskedBio bio={profile.bio} />
                </section>
              )}
              {profile.services.length > 0 && (
                <section>
                  <h2 className="mb-2.5 text-lg font-bold text-white light:text-neutral-900">Services</h2>
                  <div className="no-scrollbar flex gap-2 overflow-x-auto">
                    {profile.services.map((s) => (
                      <span
                        key={s}
                        className="shrink-0 rounded-2xl border border-white/10 bg-neutral-900 px-3.5 py-2 text-xs font-medium text-neutral-300 light:border-black/10 light:bg-white light:text-neutral-700"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* Joined communities as highlights (hidden when the owner turns them off) */}
          {(vis.showCommunities || profile.isViewerSelf) && (
            <div className="mt-5">
              <CommunityHighlights userId={profile.id} isSelf={profile.isViewerSelf} />
            </div>
          )}

          {/* Posts · offers · requests · reposts, whichever the owner shows */}
          {tabs.length > 0 && (
            <div className="mt-4">
              <ProfileContentTabs userId={profile.id} tabs={tabs} isSelf={profile.isViewerSelf} />
            </div>
          )}

          {/* meta row */}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-5 text-sm text-neutral-500">
            {profile.location && (
              <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" /> {profile.location}</span>
            )}
            {profile.website && (
              <a href={profile.website} target="_blank" rel="noreferrer noopener" className="flex items-center gap-1.5 text-neutral-400 hover:text-white light:text-neutral-500 light:hover:text-neutral-900">
                <Globe className="h-4 w-4" /> {profile.website.replace(/^https?:\/\//, "")}
              </a>
            )}
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              Joined {new Date(profile.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
            </span>
          </div>

          {/* ── Rating / trust ── */}
          <div className="mt-5 px-5">
            <TrustCard
              trust={{
                overall: ratingSummary.overall,
                ratingCount: ratingSummary.ratingCount,
                badge: ratingSummary.badge,
                roles: roleRows.map(([role, r]) => ({
                  role,
                  tier: tierFor(trust.tiers, role),
                  overall: r.overall,
                  ratingCount: r.ratingCount,
                })),
                badges: trust.badges,
                criteria: {
                  responsiveness: ratingSummary.responsiveness,
                  quality: ratingSummary.quality,
                  timeliness: ratingSummary.timeliness,
                  value: ratingSummary.value,
                },
                reviews: recentRatings.map((r) => ({
                  id: viewer ? r.id : undefined,
                  name: r.rater.name,
                  avatarUrl: r.rater.avatarUrl,
                  comment: r.comment ?? "",
                  createdAt: r.createdAt.toISOString(),
                })),
              }}
              footer={<FinePrint d={DISCLAIMERS.ratings} inset={false} className="mt-3" />}
            />
          </div>

          {/* ── Credentials (self-declared in onboarding) ── */}
          {credentials.length > 0 && (
            <section className="mt-5 px-5">
              <h2 className="mb-2 px-4 text-[12.5px] font-medium uppercase tracking-[0.06em] text-neutral-500">Credentials</h2>
              <div className="divide-y divide-neutral-800 rounded-2xl border border-neutral-800 bg-neutral-900/50 light:divide-neutral-200 light:border-neutral-200 light:bg-white/50">
                {credentials.map((c) => (
                  <div key={c.label} className="flex items-center justify-between px-4 py-3 text-[15px]">
                    <span className="text-neutral-300 light:text-neutral-700">{c.label}</span>
                    <span className="text-white light:text-neutral-900">{c.value}</span>
                  </div>
                ))}
              </div>
              <FinePrint d={DISCLAIMERS.selfDeclared} className="mt-2" />
            </section>
          )}
        </>
      )}
    </main>
  );
}
