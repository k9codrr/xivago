import { CONTACTS } from "@/lib/legal";
import { mail } from "./shared";

/** Public page linked from the Google Play Data safety form: works without the app or a sign-in. */
export function deleteAccountMarkdown(): string {
  return `You can delete your xivago account and its data at any time, for free.

## Delete in the app (fastest)

1. Open xivago and sign in.
2. Go to **Settings** (menu > Settings and privacy).
3. Tap **Delete account**.
4. Optionally download a copy of your data first.
5. Confirm. Your account is deleted at once.

## Delete without the app

If you can't sign in or no longer have the app, email ${mail(CONTACTS.privacy)} from the email address on your account (or include the mobile number you signed in with) with the subject **"Delete my account"**. To protect you, we may ask you to confirm with a one-time code. We act within 7 days and email you when it's done.

## What is deleted

- Your profile, photo, bio and settings.
- Your Requests, Offers, posts, comments, polls, reactions, bookmarks and ratings you gave.
- Your chat messages and uploaded files, and your Ask xivago conversations.
- Your followers, follows, community memberships, consents and nominee.
- Any remaining credits (ask for a refund of unspent purchased credits first, see the [Credits & Referral Terms](/legal/credits)).

## What we keep, and for how long

| Data | Why | How long |
| --- | --- | --- |
| Payments, invoices, refunds and the credit ledger | Indian tax and company law | 8 years |
| A record that the account was deleted and your consent history (masked email and phone, no posts or messages) | To show we acted lawfully | 8 years |
| Content we removed for breaking the law or our rules, and records of banned accounts | IT Rules 2021, Rule 3(1)(g) | At least 180 days |
| Security and access logs | DPDP Rules | 1 year |
| Encrypted backups | Disaster recovery | Overwritten within 30 days |

Details already shared with providers who took a spot on your Requests stay with them; they must delete them if you ask (see our [Privacy Policy](/legal/privacy), section 3.4).

## Delete some data without closing your account

You can delete individual posts, Requests, comments and chat messages yourself, edit or clear your profile, and withdraw optional consents (marketing, Ask xivago, request sharing) in **Settings > Privacy & data**.
`;
}
