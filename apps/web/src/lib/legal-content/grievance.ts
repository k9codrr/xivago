import { CONTACTS, GRIEVANCE_OFFICER } from "@/lib/legal";
import { mail, officerList, timelinesTable } from "./shared";

export function grievanceMarkdown(): string {
  return `We're sorry if anything on xivago has worried you, and grateful that you're telling us. This policy explains how to report content or behaviour, how to raise a grievance, how fast we respond, and what you can do if you disagree with our decision. It is published under the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, as amended (the "IT Rules"), and the Digital Personal Data Protection Act, 2023, and is part of our [Terms of Use](/legal/terms).

## 1. Our Grievance Officer

${officerList()}

For questions about your personal data you can also write to ${mail(CONTACTS.privacy)}.

## 2. What you can raise

- Content you believe is unlawful or breaks our [Terms](/legal/terms) or [Community Guidelines](/legal/community-guidelines).
- Harassment, threats, impersonation or fraud.
- Intimate or sexual images of you shared without consent, including morphed or AI-made images.
- Misuse of your details by a provider who took a spot on your Request.
- A fake or misleading Request, Offer, profile or rating.
- Infringement of your copyright, trademark or other intellectual property.
- A moderation decision about your own content or account that you think was wrong.
- How we handle your personal data, or a request to use your data rights.
- Credits, payments to xivago, refunds or referral rewards.

## 3. How to report or complain

**3.1 In the app.** The fastest way is **Report**: on a post or comment (the ⋯ menu), a Request or Offer, a profile, a Community, a rating, or a chat message (tap and hold). Each report gets a reference number like R-1A2B3C4D. You can follow it in **Settings > My reports**.

**3.2 By email or post.** Write to the Grievance Officer at the email or address in section 1.

**3.3 No account needed.** Anyone, including people without a xivago account, can complain by email or post.

**3.4 What helps.** Your name and contact details; what the concern is; a link to or screenshot of the content or profile; the date and time; and for intimate images or impersonation, a short statement that the content is about you. For intellectual property see section 6.

**3.5 Confidential.** We don't tell the reported user who reported them, unless the law requires it or you agree.

## 4. How fast we respond

**4.1 Acknowledgement.** We acknowledge every complaint within **24 hours** and give you a reference number.

**4.2 Resolution.**

${timelinesTable()}

**4.3 Our decision.** We tell you what we decided, why, and what else you can do, using the contact details you gave us. In-app reports are updated in Settings > My reports and by notification.

## 5. Misuse of your details after a provider takes a spot

If a provider who took a spot on your Request keeps contacting you after you asked them to stop, shares or sells your details, contacts you through channels you didn't share, or harasses you, report them from the chat or their profile and block them. We treat these reports as a priority. We may suspend the provider, require them to delete your details, and support you if you complain to the police or the Data Protection Board of India.

## 6. Intellectual property and defamation notices

If you believe content on xivago infringes your copyright, trademark or other rights, or defames you, send a notice to ${mail(GRIEVANCE_OFFICER.email)} with:

1. your name and contact details, and your authority if you act for the rights owner or the person concerned;
2. the work, mark or statement concerned and why it is infringing or defamatory;
3. the link to or a description of the content;
4. evidence of your rights where available (for example a registration certificate);
5. a statement that you believe in good faith the use is not authorised by the owner or the law; and
6. a statement that the information in your notice is accurate.

We may share your notice with the user who posted the content so they can respond. Accounts that repeatedly infringe others' rights may be closed. Buying a featured placement or response spots does not let anyone have honest posts or ratings removed.

## 7. If you disagree with our decision

**7.1 Internal review.** Reply to our decision quoting your reference number within 30 days, and the Grievance Officer will review it.

**7.2 Grievance Appellate Committee.** If you are not satisfied with the Grievance Officer's decision, you can appeal to the Grievance Appellate Committee set up by the Government of India under the IT Rules within 30 days of the decision, online at [gac.gov.in](https://gac.gov.in). We follow the Committee's orders.

**7.3 Data Protection Board of India.** For complaints about your personal data, if you're not satisfied after our process, you can complain to the Data Protection Board of India.

**7.4 Consumer commissions.** As a consumer you can also approach a Consumer Disputes Redressal Commission, or call the National Consumer Helpline on **1915**.

## 8. Emergencies and crimes

If you or anyone else is in immediate danger, call **112** first. For cybercrime, including online fraud, report at [cybercrime.gov.in](https://cybercrime.gov.in) or call **1930**. We cooperate with law enforcement as the law requires.

## 9. Law enforcement and government requests

Authorised agencies can send requests to ${mail(CONTACTS.lawEnforcement)}. We answer lawful requests and orders within the times the IT Rules and other laws set, after checking each one is lawful, specific and proportionate.

## 10. Using this process fairly

Please use this process in good faith. Knowingly filing false or frivolous complaints breaks our Terms and, for personal data, the duties of Data Principals under section 15 of the DPDP Act, and may lead to action on the account.
`;
}
