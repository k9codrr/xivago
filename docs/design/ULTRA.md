# xivago · Ultra design system

Branch `design/ultra`. Baseline before the redesign: tag `design-baseline`.

Direction: **cinematic restraint** (vibrant.design ref: Apple HomeView) for type,
depth and motion, plus **quiet bento surfaces** (ref: Mobbin bento grid) for cards
and grids. Patterns were taken from the references; no copy, imagery or assets were.

## Rules

| Area | Rule |
|---|---|
| Canvas | Pure black (`neutral-950` = `#000`). Elevation by tone: `neutral-900` `#1c1c1e` → `neutral-800` `#2c2c2e`. |
| Accent | **One**: brand indigo. Fills `brand-600` (white text, 6.3:1), text on black `brand-400` (6.9:1), rings `brand-500`. No iOS blue, no purple/teal/orange tints. Semantic colours only for meaning: green = money/open, amber = priority, red = destructive. |
| Surfaces | Borderless. `rounded-[24px]` cards, `ring-1 ring-inset ring-white/[0.06]` hairline, no inner glow, no gradient fill. |
| Light | At most one soft radial **key light** from the top of a screen, in brand indigo at ≤ 0.28 alpha. Never blurred colour blobs. |
| Type | Geist everywhere (no inline SF Pro). Display/titles tight: `text-display` (−0.035em), `text-title` (−0.028em), section heads `24px / −0.03em`. Labels in sentence case, never uppercase + wide tracking (except stamps and micro badges). |
| Actions | Pills. One saturated primary per screen (`bg-brand-600`), secondary is tonal (`bg-white/[0.08]`) or ink (white on black). |
| Motion | `--ease-out-quint` for everything; `.press` (scale .97) on tappables; `.rise` staggered entrance. Both off under `prefers-reduced-motion`. |
| Icons | Lucide, chosen for meaning. No decorative `Sparkles`. |
| Data | Never show invented numbers as live stats. |

Utilities live in `apps/web/src/app/globals.css` (`text-display`, `text-title`,
`text-headline`, `text-caption`, `press`, `rise`, `card-shell`).

## Going back

Every area is its own commit, so any part can be undone on its own:

```bash
git log --oneline design-baseline..design/ultra   # list the redesign commits
git revert <sha>                                  # undo one area, keep the rest
git checkout offer-flow-v2                        # the whole app as it was
```
