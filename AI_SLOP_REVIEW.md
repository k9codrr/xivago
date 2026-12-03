# AI Slop Review: xivago (full project)

Date: 2026-12-03 · Scope: `apps/web` (all routes and components) plus root docs.
Method: grep sweep for common AI-generated tells, then a read of the worst files.
This file lists findings only. Nothing has been changed.

Severity: **High** = visible to every user or badly bloats the code · **Med** = noticeable · **Low** = cleanup.

---

## 1. Worst offenders (fix these first)

| # | Route / Part | File | What's slop | Sev |
|---|---|---|---|---|
| 1 | `/explore` | `apps/web/src/app/explore/page.tsx` | **~740 of 1613 lines are commented-out code**: three full old `export default function Explore()` versions (lines ~11, 163, 342, 579) plus old helpers (`BentoCard`, `ScoreGauge`, `Sparkle`, `SpendPie`, `Wheel`, `HomeGlyph`…). The live page has the most decoration in the project: 29 gradients, 36 glow/drop-shadows, 7 blur blobs. | High |
| 2 | Post a demand (modal used across the app) | `apps/web/src/components/post-demand-modal.tsx` | 2905 lines, about 724 of them commented-out code (e.g. lines ~536, ~1257). One file holds every step of the form. | High |
| 3 | `/settings` → Appearance | `components/settings/*-picker.tsx`, `settings-form.tsx:280-330` | Six "pick your style" pickers (feed cards, home hero, category icons, post drawer, demand drawer, bottom nav, plus explore icons). This is the AI habit of shipping every variant instead of picking one. Each row also has a gradient icon chip (`from-fuchsia-400 to-purple-600`, `from-pink-400 to-rose-600`, `from-indigo-400 to-violet-600`). | High |
| 4 | Category icons (feed, categories, niche) | `components/category-icons/designs-1.tsx`, `designs-2.tsx`, `designs-3.tsx`, `detailed.tsx`, `kit.tsx` | About 3,400 lines of five alternative icon sets, kept only so the picker can switch between them. Pick one set and delete the rest. | High |
| 5 | `/explore/[tab]` | `apps/web/src/app/explore/[tab]/page.tsx` | 1433 lines, about 387 of them commented out. | Med |
| 6 | Bottom nav (every page) | `apps/web/src/components/bottom-nav.tsx` | 1241 lines: two nav designs ("glass" and "modern"), liquid-glass lens with "specular rim + inner glow" (~line 1219), glow tuning constants (`glow`, `glowSpread`, `glowFalloff` ~631-650), and about 238 commented-out lines. | Med |

---

## 2. Visual tells, by route

### `/explore` (`app/explore/page.tsx`)
- Purple glow badge: `bg-gradient-to-br from-[#6d5cf6] to-[#7c3aed] shadow-[0_0_18px_rgba(124,58,237,0.55)]` (~1435).
- Three promo cards, each with a different 3-stop dark gradient (~1400-1412).
- `MiniTile` grid: every tile gets a blurred `Glow` blob and a different color tint (indigo, amber, orange, rose, sky, violet) (~1325-1334, 1525). This is rainbow tinting with no meaning behind the colors.
- Eyebrow labels: `uppercase tracking-[0.16em] text-indigo-300/70` (~1475) and footer `tracking-[0.12em] uppercase` (~1417).
- Hero background: radial purple gradient, blurred colored blocks, noise overlay (~1591-1599).
- Credits card `linear-gradient(135deg,#1e1b4b…)` (~1364).

### `/credits` (`app/credits/page.tsx`)
- Gradient text on the balance: `bg-gradient-to-r from-white via-white to-neutral-500 bg-clip-text text-transparent` (~245). Classic tell.
- 4 more gradients.

### `/login`, `/signup` (`components/auth-backdrop.tsx`)
- Blurred violet blobs (`from-violet-400/25`, 3 blur layers, glows). The usual "AI landing page aurora".
- `app/(auth)/login/page.tsx` also has about 83 commented-out lines.

### `/featured` (`app/featured/page.tsx`, `components/featured/stack-hero.tsx`, `hero-slider.tsx`)
- `Sparkles` icons, gradients (7 in stack-hero), blur and glow, uppercase tracked labels.

### `/spin` (`app/spin/page.tsx`, `components/spin-wheel.tsx`)
- Blur blobs, gradients, glow on the wheel, "Bonus spin unlocked!" copy.

### `/invite` (`app/invite/page.tsx`)
- `Sparkles` icons, 5 uppercase/wide-tracking labels, blur.

### `/spends` (`app/spends/page.tsx`)
- 4 gradients and a blur blob.

### Home feed `/` (`components/demand-card.tsx`, `feed-interactive-section.tsx`, `feed-tabs.tsx`)
- `demand-card.tsx`: random `fallbackGradient(demand.id)` used when a card has no image (~322), `Sparkles`, 4 uppercase tracked labels, and about 96 commented-out lines.
- `feed-interactive-section.tsx`: 4 glow shadows.
- `feed-tabs.tsx`: blur blobs and glow.
- `feed-list.tsx`: about 133 commented-out lines.

### Demand detail drawer (`components/modern-demand-drawer.tsx`)
- `Sparkles`, gradients, uppercase tracked labels. The name "modern-" is itself a tell, and it sits next to `demand-detail-sheet.tsx`, which does the same job.

### `/settings` (`components/settings/*`)
- Every picker preview is a saturated gradient phone mock (`from-[#BF5AF2] via-[#5E5CE6]`) in `nav-style-picker.tsx`, and the same in hero, sheet, drawer and card pickers.
- `sound-toggle.tsx`: pink-to-rose gradient chip.

### Celebrations (used on post, pay, scan)
- `components/celebration.tsx` (443 lines, glow on every kind) and `components/confetti-burst.tsx`: two confetti systems.

### Icon-only "sparkle" usage (18 files)
`Sparkles` used as decoration in: `glass-morph.tsx`, `category-icon.tsx`, `post-demand-modal.tsx`, `stack-hero.tsx`, `side-menu.tsx`, `modern-demand-drawer.tsx`, `for-you-strip.tsx`, `hero-slider.tsx`, `recommended-people.tsx`, `demand-card.tsx`, `celebration.tsx`, `add-credits-modal.tsx`, `invite/page.tsx`, `featured/page.tsx`, `explore/[tab]/page.tsx`, `admin/admin-shell.tsx`.

### Skeleton pulsing (fine in itself, but overused)
`animate-pulse`/`animate-ping` in 16 files (`community-list.tsx` x6, `suggested-users.tsx` x4, `feed-list.tsx` x4, `chats`, `activity`, `bookmarks`, `admin`…). Check that none of these pulse on real content rather than on loading states.

### Emoji used as UI icons
- `components/category-filter-bar.tsx:128`: "📍 25km radius"
- `app/chats/page.tsx:50-56`: "Say hello 👋", "📷 Photo", "🎥 Video", "📎 Document"
- `app/chats/[id]/page.tsx:710, 865`
- `components/discover-deck.tsx:98`: "You're all caught up 🎉"
- `components/post-demand-modal.tsx:2741`: 📎 count
- (Chat reactions and the deal check-in mood scale are fine; emoji make sense there.)

---

## 3. Decorative UI-kit primitives (copied component-library effects)

All under `apps/web/src/components/ui/`:

| File | Lines | Note |
|---|---|---|
| `liquid-glass.tsx` | 457 | Glassmorphism effect |
| `glass-morph.tsx` | 410 | Second glass effect, uses Sparkles |
| `glass-sheet.tsx` | 103 | Third glass variant |
| `aurora-slider.tsx` | 232 | Aurora gradient |
| `shimmer-button.tsx` | 96 | Shimmer CTA |
| **`shimmer-button copy.tsx`** | — | **Leftover duplicate, delete** |
| `halo-tabs.tsx` | 158 | Glow tabs |
| `family-drawer.tsx` | 693 | |
| `snap-sheet.tsx` | 483 | Overlaps `sheet.tsx` and `drawer.tsx` |
| `animated-ticket.tsx` | 204 | One user |

`backdrop-blur` shows up in 56 files and `rounded-2xl/3xl` in 86. Pick one radius scale and use blur only for overlays.

---

## 4. Dead and duplicate code

**Never imported (safe to delete after a quick check):**
- `components/feed-view-switcher.tsx`
- `components/notification-bell.tsx`
- `components/ui/carousel.tsx`
- `components/ui/expandable-screen.tsx`
- `components/ui/shimmer-button copy.tsx`

**Components that do the same job (pick one of each group):**
- Swipe: `SwipeableCardStack.tsx`, `swipe-card.tsx`, `swipe-demand-deck.tsx`, `discover-deck.tsx`
- Pull to refresh: `pull-to-refresh.tsx` and `logo-pull-to-refresh.tsx`
- Demand detail: `demand-detail-sheet.tsx`, `modern-demand-drawer.tsx`, and `components/demand-detail/`
- QR: `qr-scanner-modal.tsx` and `inline-qr-scanner.tsx`
- Confetti: `celebration.tsx` and `confetti-burst.tsx`
- Sheets: `ui/sheet.tsx`, `ui/drawer.tsx`, `ui/snap-sheet.tsx`, `ui/glass-sheet.tsx`, `ui/family-drawer.tsx`

**Files that are mostly commented-out code (number of commented code lines):**
| File | Lines |
|---|---|
| `app/explore/page.tsx` | ~740 |
| `components/post-demand-modal.tsx` | ~724 |
| `app/explore/[tab]/page.tsx` | ~387 |
| `components/bottom-nav.tsx` | ~238 |
| `lib/categories.ts` | ~225 |
| `components/feed-list.tsx` | ~133 |
| `app/u/[id]/page.tsx` | ~111 |
| `components/demand-card.tsx` | ~96 |
| `components/profile-tabs.tsx` | ~89 |
| `app/(auth)/login/page.tsx` | ~83 |
| `components/whatsapp-otp-login.tsx` | ~63 |
| `components/forum/forum-post-card.tsx` | ~58 |

Git already keeps the history, so these blocks can go.

---

## 5. Repo root

- `new-readme.md`: this isn't a README. It's a pasted AI chat transcript about using Telegram as storage. Delete it or move it into `docs/notes/`.
- `DIGILOCKER_VERIFICATION copy.md`: a near-duplicate of `DIGILOCKER_VERIFICATION.md` (the files differ slightly). Merge them and delete the copy.
- `apps/web/tsconfig.tsbuildinfo` is tracked and modified. It's a build artifact, so add it to `.gitignore`.

---

## 6. Suggested order

1. Delete the dead and commented-out code (sections 4 and 5). No visual change, and it removes thousands of lines.
2. Pick one variant for each Settings → Appearance picker, then delete the pickers and the unused icon sets and nav and drawer designs.
3. Clean up `/explore`, `/credits` and the auth backdrop: no gradient text, no glow blobs, no rainbow tints, one card surface.
4. Swap decorative `Sparkles` and emoji labels for plain icons or text.
5. Merge the duplicate sheet, swipe and confetti components.

Tip: the `unslop` skill (`/unslop:unslop`) can do step 3 for each screen.
