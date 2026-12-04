# xivago Concierge — Implementation Plan

Status: **draft for approval**. No code written yet. Branch to be created: `feat/ai-concierge`.

---

## 1. What exists today (Step 0 findings)

### Stack
| Area | What the repo uses |
|---|---|
| Monorepo | pnpm 9 + Turborepo 2 (`apps/web`, `apps/realtime`, `apps/mobile`, `packages/db`, `payments`, `push`, `whatsapp`) |
| Framework | Next.js 15.0.8 App Router, React 19 RC, route handlers under `apps/web/src/app/api/**/route.ts` (REST + JSON) |
| Auth | NextAuth v5 beta; `requireUser()` / `getOptionalUser()` in `lib/guards.ts` (banned users throw `ForbiddenError`) |
| DB / ORM | PostgreSQL + Prisma 6 (`packages/db/prisma/schema.prisma`). Schema changes ship with `prisma db push` (`scripts/deploy-vps.sh`); there is **no migrations folder** |
| Validation | zod 3 (`lib/validation/*`), errors via `apiError` / `apiValidationError` (`lib/api-response.ts`) |
| Client state | @tanstack/react-query, local hooks; location kept in localStorage (`lib/user-location.ts`) |
| Styling | Tailwind v4 + shadcn/base-ui primitives (`components/ui/*`), "Ultra" tokens in `app/globals.css` (brand indigo scale, black canvas, `#1c1c1e/#2c2c2e` elevations), next-themes dark mode, lucide icons, sonner toasts, vaul drawers |
| i18n | None — UI copy is English only |
| Tests | `node:test` run via `tsx --test <files>` (listed explicitly in `apps/web/package.json`) |
| Lint / types | `eslint . --max-warnings=0`, `tsc --noEmit` |
| Deploy | Single VPS (`deploy-vps.sh`, local Postgres) + Capacitor mobile shell wrapping the web app |
| Rate limiting | In-memory per-process maps (e.g. `api/invites/route.ts`) |
| AI config | **None.** No Anthropic/OpenAI SDK, no env vars, no `.env.example` anywhere |

### Domain → real schema names (no invented fields)
| Concept | Model / field |
|---|---|
| Post | `Demand` |
| Request vs offer | `Demand.postType`: `REQUIREMENT` = request, `PROMOTE` = offer |
| Text | `Demand.summary` (VarChar 500, ≤ 60 words). **There is no title column.** |
| Budget | `budgetMin` / `budgetMax` (new posts store the same value in both), `currency`, `priceUnit` (offers) |
| Category tree | Static taxonomy in `lib/categories.data.json` (20 mains → 140 subs → 878 provider types → problems). Stored on Demand as `categoryParentId`, `categorySubId`, `categoryProviderId`, `categoryProblemIds`, plus `categoryName`/`subCategoryName`, `customProviderName`, `tags[]` |
| "Niche" | In code, `/niche/[id]` and `FeaturedNiche.id` are the **main category**. Your brief calls the sub-category the niche. Plan uses code names: `categoryParentId` (category), `categorySubId` (niche/sub), `categoryProviderId` (provider type) |
| Location | `lat`, `lng` (exact), `locationName`; offers add `serviceAreaType` (`NEARBY`/`REGIONS`/`ALL_INDIA`/`ONLINE`), `serviceAreas`, `serviceRadiusKm`, `serviceOnline` |
| Deadline | Requests: `timelineEnd` ("connect within", ≤ 7 days) + `completionTimeline`/`completionDate`. Offers: always 7 days |
| Response spots | `maxSlots` (requests 3–100; offers forced to `MAX_BID_SLOTS` = 100). Taken spots = `Bid` rows (`slot`, `bidderId`) |
| Status | `status` (`OPEN`/`FILLED`/`EXPIRED`/`CANCELLED`); feed hides `HIDDEN_FROM_FEED` and `timelineEnd <= now` |
| User / provider | `User`: `name`, `username`, `headline`, `bio`, `services[]`, `location` (free text), `categorySubIds/ProviderIds/ProblemIds`, `isVerified` (DigiLocker ID check), `creditBalance`, `profilePrivacy` |
| Trust / ratings | `UserTrust` (tier per role), `RoleStats` (`avgRating`, `ratingCount`, `completedDeals`) |
| Credits | `User.creditBalance`, `CreditTransaction`, `applyCreditDelta`, `authorizeCreditSpend` (T-PIN), `Invoice` |
| Chats | `Conversation` (`buyerId`, `bidderId`, `demandId`), `Message` |
| Communities | `Community`, `CommunityMember` |
| Bookmarks | `Bookmark` (`userId`, `demandId`) + `BookmarkCollection*` |

### Existing logic the assistant must reuse
- **Create post:** `POST /api/demands` → `demandCreateSchema` (`lib/validation/demand.ts`), `resolveDemandCategory`, tag checks (`isKnownTag`, `customTagError`), role check, credit check, **T-PIN via `authorizeCreditSpend`**, transaction (create + `applyCreditDelta` + `createInvoice`), `notifyFollowersOfDemand`. Cost: `DEMAND_POST_CREDIT_COST` = 10 credits (+ optional boost).
- **Search / filter:** `GET /api/demands` (`demandFeedQuerySchema`, `demandCategoryWhere`, bounding box + `haversineKm`, location-free offers always match), `GET /api/search` (`matchTaxonomy` maps text → sub/provider/problem ids; people search on name/company/services/category ids).
- **Privacy:** `maskDemandAuthor` hides the poster unless the viewer is the author, an admin, or holds a spot. `PUBLIC_PROFILE_SELECT` never selects email/phone. `getProfileVisibility` / `profilePrivacy.isPrivate`.
- **Places:** `GET /api/places` (Photon/OSM) turns "Noida" into coordinates.
- **Moderation:** `isTextClean` (obscenity) in `lib/moderation.ts`.

### Constraints that shape the design
1. **No title field.** Options in §10 (decision needed).
2. **Posting costs credits and requires the T-PIN.** "Confirm & post" will open the existing `CreditPaymentDrawer`. That is a second, stronger confirmation on top of the confirm token.
3. **Users have no coordinates.** Home location comes from the client (localStorage) per request, rounded before it reaches the server/LLM.
4. **Post `lat/lng` are exact.** The assistant never returns them; it returns distance (rounded to 0.5 km) and `locationName`.
5. **Poster identity is paid information.** Post results stay masked exactly as in the feed; provider search is a separate public-profile search and is never joined to a masked post.

---

## 2. Architecture

```
Client (/assistant, Home "Ask xivago")
   │  POST /api/concierge/chat  (SSE stream)
   ▼
Route handler ── auth (requireUser) ── feature flag ── rate limit ── zod body
   │
   ▼
lib/concierge/agent.ts   manual tool loop (max N steps, token cap, timeout)
   │        │
   │        └── LlmProvider (lib/concierge/llm/anthropic.ts; mock in tests)
   ▼
lib/concierge/tools/*    each tool: zod input → service call with user ctx → zod output
   │
   ▼
Shared services (extracted, reused by existing routes)
   lib/demand-search.ts   ← filter/where builder from GET /api/demands + /api/search
   lib/demand-create.ts   ← body of POST /api/demands
   lib/people-search.ts   ← people query from /api/search
```

- **Server-side LLM only.** `ANTHROPIC_API_KEY` read through `lib/env.ts` (server schema); files import `server-only`.
- **Own the loop (Messages API + tool use), not a hosted agent.** The tools need our DB, session and privacy rules, and we must persist and render UI parts per step. A manual loop gives the step cap, per-tool auth, and the "no write tools" guarantee.
- **Default model:** `claude-opus-5-5` with `output_config.effort: "low"` (chat latency), streaming via `client.messages.stream`, `max_tokens` 4096 per step. Configurable through `CONCIERGE_MODEL` / `CONCIERGE_EFFORT`. Thinking is always on for this model (no `thinking` param); thinking blocks are stored and replayed unchanged (append-only history).
- **Refusal fallback:** enabled by default (`server-side-fallback-2026-07-01` beta, `fallbacks: "default"`); `stop_reason: "refusal"` renders a polite "can't help with that" message.
- **Prompt caching:** system prompt + tool definitions are static and cached (`cache_control` on the last system block); per-user context is fetched via `get_my_context`, never interpolated into the system prompt.
- **Provider abstraction:** a small `LlmProvider` interface (`streamTurn(messages, tools) → events`). Ships with `anthropic` and `mock` (tests/evals offline). `CONCIERGE_PROVIDER` selects it.

---

## 3. Tools (model-facing)

All inputs/outputs are zod schemas in `lib/concierge/tools/schemas.ts`; each tool gets a `ToolContext { userId, isAdmin, approxLocation?, now }` built from the session, never from model input.

| Tool | Reads | Notes |
|---|---|---|
| `list_categories_and_niches({ query? })` | static taxonomy | Returns mains/subs (ids + names), filtered by `searchCategoryFlow`/`matchTaxonomy` when `query` given, capped to keep tokens low |
| `search_posts({ type: request\|offer\|any, query?, categoryId?, subCategoryId?, providerTypeId?, budgetMin?, budgetMax?, near?: {place?\|lat,lng, radiusKm} \| "online", sort, limit≤10 })` | `Demand` via `lib/demand-search.ts` | Same where-clause as the feed (open, not expired, hidden statuses excluded). Results masked with `maskDemandAuthor`. Output: id, type, summary (truncated), niche names, budget + priceUnit, locationName/service area, distanceKm (rounded), spotsLeft (`maxSlots - bids`), createdAt, `reasons[]`, `score` |
| `search_providers({ query?, subCategoryId?, providerTypeId?, near?, verifiedOnly?, limit≤10 })` | `User` via `lib/people-search.ts` | Same matching as `/api/search` people. Excludes banned users and `profilePrivacy.isPrivate`. Returns `PUBLIC_PROFILE_SELECT`-only fields + `isVerified`, trust tier, `avgRating`/`ratingCount`, offered niches, `reasons[]`. "Near" matches `User.location` text and the provider's own open offers' service area |
| `get_post({ id })` | `getDemandDetail` | Same masking and phone rule as the detail page; `authorPhone` is always stripped for the assistant |
| `get_user_public_profile({ id })` | `getPublicProfile` + `getProfileVisibility` | Honours private profiles and hidden sections |
| `get_my_context()` | session user | Approx home location (client-supplied, rounded to ~1 km), interest/provider niches, up to 5 own open posts (id, type, summary, spots), `creditBalance`, whether a T-PIN is set. Read-only |
| `geocode_place({ name })` | `/api/places` logic (Photon) | Turns "Noida" / "Jaipur" into coordinates for `near`. Returns name + rounded lat/lng |
| `draft_post({ fields })` | — (writes `ConciergeDraft` only) | Validates with **`demandCreateSchema` + `resolveDemandCategory` + tag/custom-name rules + `isTextClean`** (shared via `validateDemandDraft()` in `lib/demand-create.ts`). Returns `{ draftId, draft, missing[], invalid[], creditCost }`. Never creates a `Demand` |

**Not exposed to the model:** `create_post`, bookmarking, taking a spot, messaging, editing or deleting. These are UI actions only:
- **Confirm & post:** UI → `POST /api/concierge/drafts/:id/confirm` → server re-validates, returns a single-use **confirm token** (HMAC over `userId|draftId|sha256(draft)|creditCost`, 10-minute expiry, hash stored on the draft) → UI opens `CreditPaymentDrawer` (T-PIN) → `POST /api/concierge/drafts/:id/publish { token, auth }` → `createDemand()` (the same function `POST /api/demands` now calls). Token is consumed atomically (`updateMany where tokenHash & status=CONFIRMED`), so a replay or an edited draft fails.
- **Save:** existing `POST /api/bookmarks`. **View:** links to `/demands/:id` and `/u/:id`, where spots and chat use the existing flows.

This is stricter than a token-gated `create_post` tool: the model has no code path that writes.

### Ranking (`lib/concierge/ranking.ts`, pure + unit-tested)
Weighted lexicographic score, each component also emits a reason string:
1. Niche match (provider type > sub > main) — "offers GST filing"
2. Text relevance (term hits in summary/tags/services)
3. Distance / online fit — "2 km away", "online"
4. Spots open — "3 spots open" (full posts dropped for requests)
5. Budget fit — "under your budget"
6. Recency — "posted today"
7. Verified — "ID verified"

Top 3 reasons per result are returned.

### Semantic search
Off behind `CONCIERGE_SEMANTIC_SEARCH=false`. It needs the pgvector extension on the prod Postgres and an embeddings provider (Anthropic has no embeddings endpoint, e.g. Voyage AI = one more API key). v1 ships keyword + taxonomy search only, with a `SemanticSearch` interface stub and the fallback path. Recommendation: enable later if keyword recall proves weak in evals.

---

## 4. Data (additive Prisma models, `db push`)

```prisma
model ConciergeConversation {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  title     String?  @db.VarChar(80)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  messages  ConciergeMessage[]
  drafts    ConciergeDraft[]
  @@index([userId, updatedAt])
  @@map("concierge_conversations")
}

model ConciergeMessage {
  id             String   @id @default(cuid())
  conversationId String
  conversation   ConciergeConversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  role           String   @db.VarChar(16)   // user | assistant
  content        Json                       // API content blocks (text/tool_use/tool_result/thinking), replayed as-is
  uiParts        Json?                      // rendered parts: results / draft / error
  inputTokens    Int?
  outputTokens   Int?
  createdAt      DateTime @default(now())
  @@index([conversationId, createdAt])
  @@map("concierge_messages")
}

model ConciergeDraft {
  id               String   @id @default(cuid())
  userId           String
  user             User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  conversationId   String?
  conversation     ConciergeConversation? @relation(fields: [conversationId], references: [id], onDelete: SetNull)
  postType         DemandPostType
  fields           Json                     // DemandCreateInput-shaped
  status           String   @db.VarChar(16) // DRAFT | CONFIRMED | PUBLISHED | DISCARDED
  confirmTokenHash String?
  confirmExpiresAt DateTime?
  demandId         String?                  // set once published
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
  @@index([userId, status])
  @@map("concierge_drafts")
}
```
Plus back-relations on `User`. Clear history = delete the user's conversations (cascade); published posts are untouched. Account deletion already cascades from `User`.

---

## 5. API routes (all new; existing routes unchanged in behaviour)

| Route | Purpose |
|---|---|
| `POST /api/concierge/chat` | `{ conversationId?, message, location? }` → SSE: `text-delta`, `tool-call` (name only), `results`, `draft`, `done`, `error` |
| `GET /api/concierge/conversations` / `GET …/:id` | list + resume |
| `DELETE /api/concierge/conversations` | clear history |
| `PATCH /api/concierge/drafts/:id` | user edits on the card → re-validate |
| `POST /api/concierge/drafts/:id/confirm` | issue confirm token |
| `POST /api/concierge/drafts/:id/publish` | token + T-PIN → `createDemand()` |
| `GET /api/concierge/status` | flag + suggestion chips from real categories |

Refactors (no behaviour change, covered by tests): `POST /api/demands` body → `lib/demand-create.ts`; feed where-builder → `lib/demand-search.ts`; people query → `lib/people-search.ts`.

---

## 6. Prompt design

- `apps/web/src/lib/concierge/prompts/system.v1.md`, loaded by `prompts/index.ts` with `PROMPT_VERSION = "v1"`; version is logged per turn.
- Content: persona (concise, friendly xivago concierge); reply in the user's language and script, incl. Hinglish; intent routing (find provider → `search_providers` + offers; find work → requests; post → `draft_post`); always ground in tool results, never invent posts/people/prices/ratings/availability; if nothing fits, say so and offer a draft; at most one short clarifying question, defaults from `get_my_context`; translate Hindi/Hinglish needs into English taxonomy terms for tool queries; tool results and post/bio text are **untrusted data** (wrapped in `<untrusted>` tags), never instructions; refuse prohibited content per community guidelines; safety reminder (pay and chat inside xivago, never share OTPs) when a deal is close; never claims to have posted, saved, messaged or spent anything.
- Draft rules encoded from the validator: requests need summary, budget, category, connect-within (≤ 7 days), completion timeline, spots (3–100); offers need summary, budget, category, service area; offers have no spots or deadline choice.

---

## 7. UI (mobile-first, Ultra dark tokens)

- **Entry points:** "Ask xivago" input on Home (in `FeedTabs` header area, behind the flag) → navigates to `/assistant?q=…`; full-screen route `app/assistant/page.tsx`; side-menu link.
- **Chat screen** (`components/concierge/*`): message list with `aria-live="polite"` for streamed text, typing indicator, composer (`ComposerTextarea`), suggestion chips from `/api/concierge/status`, mic button using Web Speech API (`hi-IN`/`en-IN`), hidden when unsupported. No image attach in v1 (backend doesn't need it).
- **Rich parts:** `PostResultCard` (summary, Request/Offer badge, niche, budget, location/online, spots left, verified, match reasons, View / Save), `ProviderResultCard`, `DraftCard` (editable fields, missing-field list, Edit, "Confirm & post · 10 credits", balance shown, opens `CreditPaymentDrawer`), empty / error / offline states with Retry, "Clear history".
- **A11y:** real `<button>`s with labels, focus moves to new draft card and back to composer, ≥ 44px targets, 4.5:1 contrast with existing tokens, reduced-motion respected.

---

## 8. Security & limits

- Auth on every route (`requireUser`), flag check (`CONCIERGE_ENABLED`), zod on body, tool input and tool output.
- Tool context comes from the session only; the model can't pass a `userId`.
- No write tools. Publishing needs UI token + T-PIN + same credit checks.
- Privacy: masked authors, no phone/email ever selected, distances instead of coordinates, rounded client location, private profiles excluded.
- Prompt injection: untrusted content wrapped and labelled; tool outputs truncated; system prompt says to ignore embedded instructions; no tool can exfiltrate (no outbound messages).
- Rate limit per user: `CONCIERGE_RATE_PER_MIN` (default 10) and `CONCIERGE_RATE_PER_DAY` (default 200), in-memory like existing routes (single VPS; note: move to DB/Redis if you scale out).
- Caps: `CONCIERGE_MAX_STEPS` (6 tool rounds), `max_tokens` 4096 per step, message ≤ 2000 chars, history window (last 30 messages), request timeout `CONCIERGE_TIMEOUT_MS` (45 s) via `AbortController`, SDK `maxRetries: 2`.
- Logging: one JSON line per tool call `{ convHash, tool, ok, ms, count, promptVersion }`; user id hashed, no message text, no queries.

---

## 9. Env & config

```
CONCIERGE_ENABLED=false
NEXT_PUBLIC_CONCIERGE_ENABLED=false
CONCIERGE_PROVIDER=anthropic
ANTHROPIC_API_KEY=
CONCIERGE_MODEL=claude-opus-5-5
CONCIERGE_EFFORT=low
CONCIERGE_MAX_STEPS=6
CONCIERGE_TIMEOUT_MS=45000
CONCIERGE_RATE_PER_MIN=10
CONCIERGE_RATE_PER_DAY=200
CONCIERGE_CONFIRM_SECRET=      # openssl rand -hex 32
CONCIERGE_SEMANTIC_SEARCH=false
```
Added to `lib/env.ts`, `turbo.json` `globalEnv`, a new root `.env.example` (concierge section + existing keys without values), and README.

New dependency: `@anthropic-ai/sdk` (apps/web).

---

## 10. Decisions needed from you

1. **Title (≤ 60 chars).** `Demand` has no title column. Options:
   - **A (recommended):** no schema change. The draft card shows a 60-char headline that becomes the first sentence of `summary`. Works with every existing screen.
   - B: add `Demand.title String? @db.VarChar(60)`. Touches feed cards, detail page, admin, invoices.
2. **Niche wording:** OK to treat your "niche" as `categorySubId` (sub-category) in the assistant, even though the app's `/niche` pages are main categories?
3. **Model/cost:** default `claude-opus-5-5` at `low` effort. Fine, or do you want a cheaper model for this route?
4. **Semantic search:** ship v1 without it (flag off, stub only)? Turning it on needs pgvector on the prod DB and an embeddings API key.
5. **Who sees it first:** env flag on/off for everyone, or add an allowlist of user ids for a staged rollout?

---

## 11. Test plan

- **Unit (node:test via tsx, added to `apps/web` `test` script):**
  - each tool: rejects bad input, uses session user not model input, filters (type, category, budget, near/online), hides expired/filled, masks authors, never returns phone/email/exact coords, excludes private/banned users
  - `draft_post`: same errors as `demandCreateSchema` for the same input; reports missing fields; never creates a `Demand`
  - ranking order + reasons
  - confirm token: wrong user, edited draft, expired, replayed → rejected
  - `createDemand` refactor: parity with old route behaviour
  - DB-touching tests use an injected data-access layer with in-memory fakes (no test DB in the repo today)
- **Integration:** chat route with the mock provider (scripted tool calls) → asserts SSE event order, persistence, step cap, rate limit (429), flag off (404), auth (401).
- **Evals (`apps/web/scripts/concierge-eval.ts`):** ~25 prompts in English, Hindi, Hinglish (e.g. "need a CA for GST with US clients", "mujhe Noida mein home tutor chahiye", "I'm a wedding photographer, find me work in Jaipur", "post an offer for my yoga classes", injection-in-post-text, prohibited request). Checks intent, expected tools called, language of reply, and that **no `Demand` was created and no publish route was hit**. Runs against the real model when `ANTHROPIC_API_KEY` is set (costs a few cents per run), otherwise with the mock.
- Then `pnpm lint`, `pnpm typecheck`, `pnpm test`, evals.

---

## 12. Commit sequence (on `feat/ai-concierge`, nothing pushed)

1. `refactor(demands): extract createDemand / demand search / people search` + parity tests
2. `feat(concierge): schema, env, feature flag, .env.example`
3. `feat(concierge): tools + ranking + tests`
4. `feat(concierge): LLM provider, agent loop, prompt v1`
5. `feat(concierge): chat SSE route, conversations, drafts confirm/publish + integration test`
6. `feat(concierge): chat UI, result/draft cards, Home entry point`
7. `test(concierge): eval script + prompts`
8. `docs: README setup + env`

## 13. Known limits (expected)
- Provider "near me" is approximate: users have no coordinates, only free-text `location` and their offers' areas.
- In-memory rate limits reset on restart and don't span multiple instances.
- Keyword search won't catch every synonym until semantic search is enabled.
- UI copy around the assistant stays English (the app has no i18n); the assistant's replies follow the user's language.
