# Moderation and grievance SLA

Owner: Trust & Safety (until a team exists: the founder on call). Legal basis: IT Rules 2021 r.3(1)(d), r.3(2) (2026 amendment), DPDP Act s.8(10), Apple 1.2, Google Play UGC policy.

## Where reports arrive

| Source | Where staff see it |
|---|---|
| Post / profile report (demand page) | Admin > Posts > Reports |
| Profile, chat message, community, rating report (`/api/reports`) | Admin > Posts > Reports (with chat snapshot) |
| Feed post / comment report | Admin > Forum reports |
| Email to the Grievance Officer | Grievance mailbox (see `apps/web/src/lib/legal.ts`) |

## Response times

| Kind | Acknowledge | Act |
|---|---|---|
| Intimate images, nudity of a person without consent, impersonation in that context | at once | **within 2 hours** |
| Court order / government notice under s.69A or s.79(3)(b) | at once | **within 3 hours** (or the time in the order) |
| Child sexual abuse material | at once | remove at once, keep evidence, report to NCRB / cybercrime.gov.in |
| Any other report or grievance | within 24 hours | **within 7 days** (aim for 72 hours) |
| Data-rights request (access, correction, erasure) | within 24 hours | within 30 days at the latest |

## When content is removed

1. Use the admin action (remove / expire / delete / ban). It writes a `ModerationRecord` with the content and the owner's details, kept for **180 days** (longer if police or a court ask: extend `retainUntil` by hand).
2. The owner gets a "content removed" notification with the reason and how to ask for a review.
3. Resolve the report with a short note: the reporter sees it in Settings > My reports.

## Appeals

The owner may ask for a review within 30 days through the Grievance Officer. Someone other than the person who removed it reviews it within 7 days and replies by email.

## Monthly report

From 2027, publish a short monthly compliance report (reports received, actions taken) if xivago becomes a significant social media intermediary (50 lakh+ registered users in India). Until then, keep the numbers internally each month.
