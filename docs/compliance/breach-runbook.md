# Personal data breach runbook

Legal basis: DPDP Act s.8(6), DPDP Rules 2025 r.7, CERT-In Directions (28 April 2022).

## 0 – 1 hour: contain

- [ ] Note the time you learned of it. Every deadline counts from then.
- [ ] Stop the leak: rotate leaked keys (`.env` on the VPS, Razorpay, Resend, Cloudflare R2, Google/Meta OAuth, NEXTAUTH_SECRET), block the IP, take the affected route offline.
- [ ] Preserve evidence: copy nginx and app logs (`journalctl`, `/var/log/nginx`) and a database snapshot to a safe place before anything rotates.

## Within 6 hours: CERT-In

- [ ] Report to CERT-In at incident@cert-in.org.in using the form on cert-in.org.in (data breach / data leak / unauthorised access are all reportable).

## Without delay (target 24 hours): affected users and the Data Protection Board

- [ ] Tell each affected user, by email and in-app notification: what happened, when, what data, what we're doing, what they should do (e.g. change password), and the Grievance Officer's contact.
- [ ] Send the Board an initial intimation (portal once live; until then, email per the Board's notice).

## Within 72 hours: full report to the Board

- [ ] Facts, cause, timeline, number of people, data types, steps taken, steps to stop it happening again, and the user notices sent.

## Afterwards

- [ ] Write up what happened (no blame), fix the cause, add a test or alert.
- [ ] Keep this record for at least 1 year.

## Contacts

| Who | Where |
|---|---|
| Grievance Officer / DPO | `GRIEVANCE_OFFICER` in `apps/web/src/lib/legal.ts` |
| Hosting (VPS) | provider support panel |
| CERT-In | incident@cert-in.org.in, +91-1800-11-4949 |
