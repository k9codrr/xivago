# Xivago compliance review: what is built and what is missing

Reviewed 18 Dec 2026 against `policies.md` (the draft policy pack), `checklist.md` (soft launch checklist), the DPDP Act 2023 and DPDP Rules 2025, the IT Rules 2021 (2026 amendment), the Apple App Store Review Guidelines and Google Play policy.

**Updated 18 Dec 2026, after the compliance work.** Each row now shows where it stands. The **Done** column is the short answer; the notes say what was built and where. Section 9 at the bottom lists everything still left, grouped by who has to do it.

Done: ✅ done · 🟡 partly done (see note) · ❌ still left · 👤 needs you (a decision, a document, an account or a form) · ➖ not needed

Status words in the notes: "built" = code written and typechecked, "doc" = written process in `docs/compliance/`.

> **Before you deploy:** the database has new tables and columns (see section 9.1). `scripts/deploy-vps.sh` runs `prisma db push`, which adds them; nothing is dropped. Everyone will be asked to accept the new policies once (policy version `2026-12-18`).

---

## 0. Decisions (what I went with, since there was no reply)

| # | Question | What I did | Done |
|---|---|---|---|
| D1 | Chats are not end-to-end encrypted | **Changed the policies (option b).** Every policy now says chats are protected in transit and at rest, not end-to-end encrypted, and staff read them only when a chat is reported, for safety, or for a legal order. The chat safety notice says the same | ✅ |
| D2 | Credits withdrawable to a bank account | The refund screen only ever refunded through Razorpay to the **original payment method**, never to a bank account. Kept that feature and reworded it everywhere: "Refund to your original payment method", not "withdraw". The Credits Terms say purchased credits are refundable this way (less the gateway fee and GST), reward credits never are, and credits have no cash value | ✅ |
| D3 | In-app purchase on iOS/Android | Not touched. This is a business decision and big store work | 👤 |
| D4 | DigiLocker verification | Not built. All policies now say verification **is not live yet**, and that the "ID verified" badge appears only once it is | 👤 |
| D5 | Proof of age | Self-declared 18+ checkbox (unticked) at sign-up and in the consent screen. Policies say age is self-declared for now | ✅ for soft launch / 👤 later |
| D6 | Sign-up consent | **Switched to unticked checkboxes**: one required (Terms + Guidelines, read the Privacy Policy), one for 18+, and a **separate optional** marketing box. Buttons stay disabled until the required boxes are ticked | ✅ |
| D7 | Spin & Win | Kept. Spin credits are reward credits: never refundable, never cash. The Credits Terms describe the odds page and say a bonus spin is given after taking spots. **Risk left open:** a bonus spin earned by paying is "consideration + chance". See 9.3 | 🟡 👤 |
| D8 | Legal entity and contacts | All contact details now live in one file, `apps/web/src/lib/legal.ts`. Empty fields are hidden on the pages. You must fill them in (9.2) | 🟡 👤 |
| D9 | Launch scope | Policies are written for **India only** | 👤 confirm |
| D10 | Ask xivago sends text to an AI provider | Kept. Added an **AI consent** checkbox shown before the first message, checked on the server too. The Privacy Policy names the AI vendors | ✅ |

---

## 1. 🚨 Critical issues found in the code

| ID | Issue | Done | What was done |
|---|---|---|---|
| C1 | Cron route deleted every non-PRO user 30 days after sign-up (and accepted a missing secret) | ✅ | **Rewritten** (`app/api/cron/cleanup-expired-users/route.ts`). It now warns accounts inactive for **3 years**, erases them only 48 h later through the normal `deleteAccount()` (which keeps financial records), never touches admins or accounts never seen active, refuses to run without `CRON_SECRET`, and supports `?dryRun=1`. Confirmed it was **not scheduled** on prod (`crontab -l` empty, nothing in `/etc/cron.d`) |
| C2 | Policies promised E2E chats | ✅ | See D1 |
| C3 | Credits "withdrawable" | ✅ | See D2 |
| C4 | Digital goods sold through Razorpay inside the store apps | 👤 | See D3 |
| C5 | Consent line linked to Terms twice | ✅ | New checkbox text links Terms, Community Guidelines and Privacy Policy once each, at `/legal/*` |
| C6 | Facebook login with no Sign in with Apple | ❌ 👤 | Not built. Needs an Apple Developer account, a Services ID and keys. Or remove Facebook from the iOS build |

---

## 2. Moderation and UGC (Apple 1.2, Google UGC policy, IT Rules)

| ID | Item | Done | Notes |
|---|---|---|---|
| M1 | Word filter on forum posts and comments | ✅ | Already built |
| M2 | Word filter on Requests/Offers, profile, ratings, chats | 🟡 | ✅ Request/Offer text, name, username, bio, headline, company, location, rating comments. ❌ **Chat messages** are not filtered (the realtime server would need the `obscenity` package added). Chats now have Report and Block instead |
| M3 | Image nudity check (Sightengine) | 🟡 👤 | Built. Confirm `MODERATION_API_USER` / `MODERATION_API_SECRET` are set on prod |
| M4 | Report on Requests/Offers and their author | ✅ | Already built |
| M5 | Report on forum posts and comments | ✅ | Already built |
| M6 | Report on chats/messages, profiles, communities, ratings | ✅ | New `/api/reports` and a shared report sheet (`components/report-drawer.tsx`). **Profile:** ⋯ menu > Report. **Chat:** press and hold a message > Report (keeps a copy of that message and the 5 before it, even if deleted); chat profile panel > Report. **Community:** flag button on the cover. **Ratings:** "Report" under each review |
| M7 | Block a user | ✅ | New `UserBlock` table. Block/Unblock from the profile ⋯ menu and the chat profile panel; list and Unblock in **Settings > Blocked accounts**. Blocking stops messages (checked in the realtime server and when starting a chat), stops spot-taking and interest between the two, unfollows both ways, and hides the other person's posts, comments, requests, offers and profile. The blocked person isn't told |
| M8 | Report reference number + "My reports" | ✅ | Every report returns a reference. **Settings > My reports** lists all reports (posts, profiles, chats, comments…) with status and the team's note |
| M9 | Admin queue for reports | ✅ | Admin report queue now shows the new report types, the chat snapshot, rating text and community, and asks for an optional note to the reporter |
| M10 | Tell the owner when content is removed, with reason and appeal | ✅ | Admin remove/expire/delete actions now send a "Your post was removed" notification with the reason and a link to ask for a review. Reporters get "Report XV-… resolved/closed" |
| M11 | Keep removed content for 180 days | ✅ | New `ModerationRecord` table (`lib/moderation-records.ts`) stores the content and the owner's details for 180 days on every admin removal, delete, expire and ban. It has no link to the user row, so it survives account deletion. ❌ A clean-up of rows past `retainUntil` is still to add (see 9.4) |
| M12 | Written moderation SLA | ✅ doc | `docs/compliance/moderation-sla.md` (2 h intimate images, 3 h government orders, 24 h acknowledgement, 7 days other). 👤 Put real names on it |
| M13 | Label AI-generated media | ✅ | Composer shows "This photo or video is AI-generated or edited to look real" when media is attached; posts with it show an **"AI-generated or edited"** label on the media. Terms and Guidelines require it |
| M14 | Remind users of the rules every 3 months | ✅ | The same cron sends a "reminder of our rules" notification to every user active in the last 90 days, at most once per 90 days. 👤 Needs the cron scheduled (9.1) |
| M15 | Mask phone numbers and emails in public Request text | ✅ | `lib/contact-mask.ts` masks them in request summaries when posted (with tests) |
| M16 | Paid placements labelled | ✅ | Already built |
| M17 | Screenshot deterrent | ✅ | Already built |
| M18 | Anonymous author hidden on the server | ✅ | Already built |
| M19 | Store notes: "services marketplace, not anonymous chat" | ❌ 👤 | Store listing and review notes |

---

## 3. Legal pages and documents

| ID | Item | Done | Notes |
|---|---|---|---|
| L1 | Terms of Use | ✅ | Full Terms at `/legal/terms`, adapted to how the app really works (no E2E, verification not live, refunds to original method, liability cap = fees paid in the last 12 months, 7 days' notice of material changes) |
| L2 | Privacy Policy | ✅ | Full policy at `/legal/privacy`: data table, purposes, consents and how to withdraw, vendors by name (Razorpay, Cloudflare, Google, Meta, Resend, Firebase, Sightengine, Anthropic/Gemini), servers in India, retention table, rights, nominee, breach process, grievance officer, Data Protection Board |
| L3 | Community Guidelines | ✅ | `/legal/community-guidelines` |
| L4 | Credits & Referral Terms | ✅ | `/legal/credits`, matches D2 and D7 |
| L5 | Grievance Redressal & Reporting | ✅ | `/legal/grievance`, with the response-time table and appeal process |
| L6 | Legal hub `/legal` with change log; old URLs redirect | ✅ | `/legal` hub with cards, key points, grievance officer and change log. `/terms` and `/privacy` redirect to the new pages. All in-app links updated. Pages are public (no sign-in) |
| L7 | Version and effective date on each page, archive of old versions | 🟡 | Version 2.0, effective and updated dates on every page, change log on the hub. ❌ No archive of old versions yet (only one version so far) |
| L8 | Fill every placeholder | 🟡 👤 | No `[placeholders]` remain in the text. Company CIN, address, court city, and the Grievance Officer's name and phone are empty fields in `lib/legal.ts` and are hidden until filled (9.2) |
| L9 | Fix contradictions with the app | ✅ | E2E, withdrawals, verification, liability cap, "spot" wording and Threads all match the app now |
| L10 | "Posts are users' opinions" disclaimer | ✅ | New disclaimer under feed posts and on request/offer pages; community rules banner |
| L11 | Notice-and-takedown for IP and defamation | ✅ | In the Grievance page |
| L12 | Lawyer review | ❌ 👤 | |
| L13 | Legal links on every page, signed out too | ✅ | Login screen footer, consent screen, Settings > Legal (Privacy, Terms, Guidelines, Credits, Grievances, All policies) |
| L14 | **New:** public account-deletion page | ✅ | `/legal/delete-account`, works signed out (also G2) |

---

## 4. DPDP Act and Rules

| ID | Item | Done | Notes |
|---|---|---|---|
| P1 | Consent log with version, time, IP, user agent | ✅ | Now also stores the **purpose**, given/withdrawn, and context (e.g. which post) |
| P2 | 18+ confirmation recorded | ✅ | Self-declared (D5) |
| P3 | Separate, unticked consent per purpose | ✅ | Terms (sign-up), marketing (sign-up, optional), **AI assistant** (before first Ask xivago message), **sharing details with providers who take a spot** (before the first request), **provider declaration** (before the first offer and in onboarding), **using a requester's details responsibly** (before every spot is taken, checked on the server). Each is an unticked checkbox with a short notice |
| P4 | Separate marketing opt-in + switches | ✅ / 👤 | Optional box at sign-up; switch in Privacy & data. 👤 If WhatsApp ever sends promotions, that needs DLT/TRAI registration |
| P5 | Short notice before consent | ✅ | Each consent sheet says what data, why, and how to turn it off; sign-up links the Privacy Policy |
| P6 | Withdraw consent as easily as giving it | ✅ | **Settings > Privacy & data** has a switch per consent |
| P7 | Download my data | ✅ | Linked in Privacy & data. Export now also includes consents, nominee, blocked accounts, reports made, Ask xivago chats, and **who took spots on your requests** |
| P8 | Correction | ✅ | Profile edit |
| P9 | Erasure | ✅ | Already built; linked from Privacy & data |
| P10 | Nominee | ✅ | Add / edit / remove a nominee in Privacy & data (`Nominee` table, `/api/users/me/nominee`) |
| P11 | Privacy & data screen | ✅ | `/settings/privacy-data`: download, consents, nominee, policy version, delete |
| P12 | Grievance timelines and published officer | 🟡 👤 | Timelines published; officer name/phone still to fill (9.2) |
| P13 | Show which providers took a spot on my request | 🟡 | In the data export (`sharedWith`). ❌ Not yet a screen in the app |
| P14 | Breach runbook | ✅ doc | `docs/compliance/breach-runbook.md` (CERT-In 6 h, users and Board without delay, Board report 72 h) |
| P15 | Log retention | 🟡 doc | `docs/compliance/log-retention.md`. ❌ Server settings still to change (nginx/journal 1 year) |
| P16 | Inactive-account erasure with 48 h notice | ✅ | See C1. Activity is now recorded (`lastActiveAt`, at most once a day). 👤 Needs the cron scheduled |
| P17 | Processor list in the Privacy Policy | ✅ / 👤 | All named. 👤 Sign data-processing terms with each (most accept online DPAs) |
| P18 | Data in India stated | ✅ / 👤 | Policy says servers are in India. 👤 Confirm the R2 bucket's jurisdiction/region |
| P19 | Strip EXIF/GPS from photos | ✅ | `lib/strip-image-metadata.ts` re-draws JPEG/WebP photos before every user upload (posts, comments, chats, profile/cover, portfolio, request media). Orientation kept; on any failure the original is uploaded |
| P20 | Cookie banner | ➖ | Only essential cookies; the Privacy Policy explains them. Add a banner only if analytics are added |
| P21 | "Anonymous isn't untraceable" | ✅ | Plain line in the Privacy Policy and Guidelines |

---

## 5. Apple App Store

| ID | Item | Done | Notes |
|---|---|---|---|
| A1 | In-app account deletion | ✅ | |
| A2 | Privacy Policy link | 🟡 👤 | In-app ✅. Store metadata: use `https://<domain>/legal/privacy` |
| A3 | Sign in with Apple | ❌ 👤 | C6 |
| A4 | IAP | 👤 | D3 |
| A5 | UGC: filter, report, block, contact | ✅ | M2 (except chat text), M6, M7, grievance contact |
| A6 | Not "anonymous chat" | ❌ 👤 | Review notes (M19) |
| A7 | Minimum functionality / web wrapper | ❌ 👤 | Not touched. High rejection risk |
| A8 | `PrivacyInfo.xcprivacy` | ✅ | Added to `apps/mobile/ios/App/App/` and registered in the Xcode project (Copy Bundle Resources). No tracking; lists the data types used. 👤 Open Xcode once to check it shows in the App target |
| A9 | Permission strings | ✅ | Removed `NSLocationAlwaysAndWhenInUseUsageDescription`; location text now says "only while you use the app" |
| A10 | App Privacy label | ❌ 👤 | Use the same data types as the privacy manifest |
| A11 | ATT prompt | ➖ | No tracking |
| A12 | AI disclosure and permission | ✅ | D10 |
| A13 | Age rating | ❌ 👤 | |
| A14 | Demo account and review notes | ❌ 👤 | Mention: report (hold a message / ⋯ on profiles), block, Settings > Privacy & data, delete account |
| A15 | Screenshots, icons | ❌ 👤 | |
| A16 | Support and marketing URLs | ❌ 👤 | Support URL can be `/legal/grievance` |

---

## 6. Google Play

| ID | Item | Done | Notes |
|---|---|---|---|
| G1 | In-app deletion | ✅ | |
| G2 | Public deletion page | ✅ | `/legal/delete-account` (no sign-in). Use it in the Data safety form |
| G3 | Data safety form | ❌ 👤 | |
| G4 | Billing | 👤 | D3 |
| G5 | UGC: report, block, moderation | ✅ | Same as A5 |
| G6 | Closed test 12+ testers, 14 days | ❌ 👤 | |
| G7 | `allowBackup` | ✅ | Set to `false` (with `fullBackupContent="false"`) so sessions aren't copied to cloud backups |
| G8 | Target API level | ✅ | `targetSdkVersion = 36` |
| G9 | Content rating | ❌ 👤 | |
| G10 | Prominent disclosure before location | 🟡 | The app asks only when you use "near me"; check that an explainer shows before the OS prompt in the store build |
| G11 | Spin & Win vs gambling/contest policy | 🟡 👤 | D7 |

---

## 7. Features the policy pack describes

| ID | Feature | Done | Notes |
|---|---|---|---|
| F1 | DigiLocker verification | ❌ 👤 | D4. Policies say it's not live |
| F2 | Requester consent before the first Request | ✅ | "Sharing your details" checkbox before posting (post form and Ask xivago drafts); checked on the server |
| F3 | "Share my contact on unlock" switch | ➖ | The app already keeps the requester anonymous and has a share-contact field on posts; the policies describe what really happens |
| F4 | Provider obligations before taking a spot | ✅ | Checkbox sheet before every spot ("use the requester's details only for this request…"); the server refuses the spot without it (logged per post) |
| F5 | Notify the requester after a spot is taken | ✅ | Already sent by the app |
| F6 | Provider declaration checkbox | ✅ | Before the first offer and in onboarding when you choose to provide services |
| F7 | First-chat notice without "end-to-end" | ✅ | Chat safety notice now says chats aren't E2E and how to report |
| F8 | Notice before submitting a review | ✅ | In the rating sheet, with a link to the guidelines |
| F9 | Notice under the referral share button | ✅ | Referral disclaimer now adds "share only with people who'd welcome it" |
| F10 | "By paying you agree to the Credits Terms" | ✅ | In the add-credits sheet |
| F11 | Fake-lead credit return | 🟡 | Policy describes the existing refund request. ❌ No dedicated "fake lead" report flow |
| F12 | Credit expiry | ➖ | Credits don't expire (policy says so) |
| F13 | GST invoices | ✅ | |
| F14 | Communities run by Xivago | ✅ | |
| F15 | Spot limit per Request | ✅ | |
| F16 | Ratings only between parties | ✅ | Confirmed on the server (`/api/ratings` checks the engagement) |

---

## 8. Soft launch checklist (non-code)

| ID | Item | Done |
|---|---|---|
| S1 | Apple Developer account under the company | 👤 |
| S2 | Play Console (organisation) | 👤 |
| S3 | TestFlight and Play closed test | 👤 |
| S4 | Support email live (`privacy@xivago.com` must exist) | 👤 |
| S5 | Store listing text | 👤 |
| S6 | Category (Lifestyle or Business) | 👤 |
| S7 | India only in both stores | 👤 |
| S8 | Landing page | 👤 |
| S9 | Press kit | 👤 |
| S10 | Avoid releasing 23 Dec – 2 Jan | note (today is 18 Dec) |
| S11 | Named people and hours for reports | 👤 (fill `docs/compliance/moderation-sla.md`) |
| S12 | US state age laws | ➖ India only |
| S13 | GDPR/DSA | ➖ India only |

---

## 9. What's left, systematically

### 9.1 Before or right at deploy (engineering, ~1 hour)

1. **Deploy** with `scripts/deploy-vps.sh`. `prisma db push` adds: tables `user_consents`, `user_blocks`, `nominees`, `moderation_records`; columns `users.last_active_at / inactivity_notice_at / policy_reminder_at`, `reports.target_id / snapshot / resolution_note`, `consent_logs.purpose / granted / context`, `forum_messages.ai_generated`; new `ReportTarget` values. Additive only. Run it on a staging copy first if you can. The local dev database (Neon) has **not** been updated either: run `pnpm --filter @slotbook/db push` (or the deploy script) before testing locally, or the new screens will error.
2. **Schedule the cron** on the VPS, daily, e.g. `15 3 * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/cleanup-expired-users`. Run it once with `?dryRun=1` first and read the counts. Nobody is erased for 3 years after activity tracking starts, so the first real runs only send rule reminders.
3. Set `NEXT_PUBLIC_GRIEVANCE_EMAIL` (and optionally the support / law-enforcement email env vars read by `lib/legal.ts`) if they differ from `privacy@xivago.com`.
4. Test on a phone: sign up (boxes unticked, buttons disabled), post a request (sharing consent), take a spot (obligations sheet), Ask xivago (AI consent), hold a chat message > Report, block someone from their profile, Settings > Privacy & data / Blocked accounts / My reports, admin resolves a report with a note.

### 9.2 Details only you can fill (`apps/web/src/lib/legal.ts`)

- [ ] `LEGAL_ENTITY.cin`, `LEGAL_ENTITY.address`, `LEGAL_ENTITY.jurisdictionCity`
- [ ] `GRIEVANCE_OFFICER.name` and `.phone` (**the IT Rules require the name to be published**)
- [ ] Confirm `privacy@xivago.com` (or your real address) exists and someone reads it daily
- [ ] Check the company name "Xivago Private Limited" is exact

### 9.3 Decisions and legal

- [ ] **D3 payments in the store apps** (Apple IAP / Play Billing / web-only)
- [ ] **D7 Spin & Win:** a bonus spin earned by buying spots is the riskiest piece. Safest: give bonus spins for free actions only, or drop Spin & Win from the store builds
- [ ] **C6 Sign in with Apple**, or no Facebook login in the iOS build
- [ ] **D4/F1 DigiLocker:** when it goes live, update Terms s.6, Privacy s.3 and the change log
- [ ] **L12 lawyer review** of the six policies at `/legal`
- [ ] Sign DPAs with Razorpay, Cloudflare, Google, Meta, Resend, Firebase, Sightengine, Anthropic/Google AI
- [ ] Confirm Cloudflare R2 bucket jurisdiction, and Sightengine keys on prod (M3)

### 9.4 Engineering still to do (smaller, after launch is fine)

- [ ] Word filter on **chat messages** in the realtime server (add `obscenity` to `apps/realtime`) (M2)
- [ ] Monthly job to delete `moderation_records` past `retain_until` (M11)
- [ ] A screen "Who took a spot on my request" (P13, today only in the data export)
- [ ] Archive of old policy versions under `/legal/archive` once version 2.1 exists (L7)
- [ ] "Fake lead" report that returns credits within 7 days (F11)
- [ ] Hide blocked users in search results and recommendations too (feeds, comments, profiles and chats already hide them)
- [ ] Server log retention: nginx/journal logs kept 1 year, backups pruned at 30 days (P15, see `docs/compliance/log-retention.md`)
- [ ] Two problems that were there before this work: `components/fast-scroll-search.tsx` has a React types error in `tsc`, and the test `labels each post type` in `lib/demand-type.test.ts` fails ("Offer" vs "Promotion"). Neither file was touched

### 9.5 Store work

- [ ] Apple: App Privacy label (copy the privacy manifest), age rating, demo account and review notes (report, block, delete, "services marketplace, not anonymous chat"), screenshots, support URL (`/legal/grievance`), marketing URL, A7 native features
- [ ] Google: Data safety form (deletion URL `/legal/delete-account`), content rating, 14-day closed test with 12+ testers
- [ ] Both: India only, Lifestyle/Business category, don't release 23 Dec – 2 Jan

### 9.6 People and process

- [ ] Name who handles reports and when (`docs/compliance/moderation-sla.md`)
- [ ] Name who runs a breach (`docs/compliance/breach-runbook.md`)
- [ ] From 2027, keep monthly moderation numbers

*This is an engineering review, not legal advice. Have an Indian technology lawyer check the final policies and the D3/D7 answers.*
