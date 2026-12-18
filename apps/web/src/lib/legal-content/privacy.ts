import { CONTACTS } from "@/lib/legal";
import { contactsList, entityLine, mail, officerList } from "./shared";

export function privacyMarkdown(): string {
  return `Your trust matters to us. This Privacy Policy explains what personal data xivago collects, why, who we share it with, how long we keep it, and the rights you have. It is written to meet the Digital Personal Data Protection Act, 2023 (the "DPDP Act") and the DPDP Rules, 2025, and, until those Rules fully apply, the IT (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011.

> **Key points**
> - We collect only what each feature needs, and we **do not sell** your personal data or use it for third-party advertising.
> - Your Requests are posted without your name. Only providers who take a response spot see your profile name and photo, and your phone and email only if you switch on "Share contact".
> - **Anonymous hides you from other users, not from xivago.** We keep account and activity records for safety, abuse prevention and the law.
> - Chats are protected in transit and stored on our servers. They are **not end-to-end encrypted**; our safety team reads a chat only when it is reported, to investigate abuse, or when the law requires.
> - Ask xivago (our AI assistant) sends what you type to an AI provider **only after you agree**.
> - Marketing is sent only with your separate consent.
> - You can download your data, correct it, withdraw consent, nominate someone and delete your account in **Settings > Privacy & data**.
> - xivago is for adults (18+) in India.

## 1. Who we are

**1.1 Data Fiduciary.** ${entityLine()} ("xivago", "we", "us") decides why and how your personal data is processed on xivago.com, app.xivago.com, our apps and related services (the "Platform"). Under the DPDP Act, xivago is the Data Fiduciary and you are the Data Principal.

**1.2 Who this covers.** Everyone who uses the Platform: visitors, requesters, providers, community members, people invited through a referral, and anyone who contacts us.

**1.3 Privacy contacts.**

- **Privacy and data protection:** ${mail(CONTACTS.privacy)}
${officerList()}

**1.4 Language.** This policy is in English. On request we will provide the consent notices in any language listed in the Eighth Schedule to the Constitution of India.

## 2. What we collect and why

| Personal data | Where it comes from | Why we use it | Legal basis | Needed? |
| --- | --- | --- | --- | --- |
| Name, email, mobile number, password (stored only as a one-way hash) | You at sign-up; Google, Facebook or WhatsApp if you sign in with them | Create and secure your account, sign you in, send service messages | Consent | Yes |
| Confirmation that you are 18+, and your consent records (version, time, IP address, browser) | You | Meet the minimum age and prove your consent | Consent; legal obligation | Yes |
| Profile: photo, bio, headline, company, website, city, languages, interests, categories | You | Show your profile and personalise discovery | Consent | Name yes, the rest optional |
| Provider details: services, categories, self-declared credentials, experience, prices, work photos, service area | You | Show your Offers and match you with Requests | Consent | For providers |
| Requests and Offers: text, category, area, timing, budget, photos, optional exact location | You | Show your post and match it | Consent | To post |
| "Share contact" choice and what a provider sees after taking a spot | You and the Platform | Share your details only with providers who take a spot (section 4) | Consent | Optional |
| Response spots: who took a spot on which Request, when | The Platform | Deliver shared details, prevent misuse, resolve disputes | Consent; legitimate use | Automatic |
| Chat messages, photos and files | You and the people you chat with | Deliver messages; review reports; detect spam and abuse | Consent; legitimate use (safety) | To use chat |
| Posts, comments, polls, reactions, community memberships | You | Show your contributions and run Communities | Consent | Optional |
| Ratings you give and receive | You and other users | Publish ratings and detect fake ones | Consent | Optional |
| Messages to Ask xivago and its answers | You | Answer your questions and draft posts (section 5) | Consent | Optional |
| Activity and preferences: searches, categories viewed, posts you interact with, saved items, app settings | Your use | Recommendations and personalisation | Consent | Automatic while you use xivago |
| Credits, payments, invoices, refunds (we never see full card, UPI or bank details) | You and Razorpay | Process purchases and refunds, issue invoices, keep tax records, prevent fraud | Consent; legal obligation (tax law) | To buy |
| Referral and Spin & Win records | The Platform | Credit rewards and detect abuse | Consent | Optional |
| Marketing choice | You | Send marketing only if you agreed | Consent | Optional |
| Reports, blocks, support requests, grievances and moderation records | You and other users | Respond to you, enforce our Terms, meet IT Rules duties | Legitimate use (legal obligation) | As needed |
| Device and technical data: IP address, device type, operating system, app version, push token, crash and security logs | Collected automatically | Keep the Platform secure, prevent fraud, fix errors, keep legally required logs | Legitimate use (security, legal obligation) | Yes |
| Precise location | Your device, only if you allow it | Show people and posts near you. We save your area, not a live track | Consent | Optional, switch off any time |
| Nominee: name, relationship, email or phone | You | Let that person exercise your rights after your death or incapacity | Consent | Optional |

**2.1 What we don't ask for.** We don't ask for religion, caste, health, sex life, political opinions or bank account numbers. Please don't post them; if you do in a public post, others will see it and you can delete it any time.

**2.2 Information about other people.** If you share someone else's personal data (for example in a Request or chat), make sure you are allowed to and share only what is needed.

**2.3 Identity verification.** We do not verify government ID today. If we introduce it, we will ask for your separate consent first, use a licensed partner, and keep only the result and a one-way code, never images or copies of your ID or your Aadhaar number. This policy will be updated before it starts.

## 3. Anonymous Requests and response spots

**3.1 Before a spot is taken.** A Request shows its text, category, general area, timing, budget, spots left and posting date. Your name, photo and contact details are hidden from everyone except you and our team.

**3.2 Keep the text anonymous.** Please don't write your name, phone, email or address in a Request. We automatically hide phone numbers and email addresses in Request text, but this may not catch everything.

**3.3 When a provider takes a spot.** With the consent you give before your first Request, we show that provider (and only that provider) your profile name and photo, any location or photos on the Request, and a chat with you. Your phone and email are shared only if you switched on "Share contact" for that Request. You choose how many spots a Request has.

**3.4 After sharing.** The provider then holds those details. Our Terms let providers use them only to respond to your Request and forbid copying, selling, sharing and unwanted contact. A provider who keeps your details outside xivago is separately responsible for them under the DPDP Act. You can see which providers took a spot on each of your Requests in My requests.

**3.5 Anonymous is not invisible to xivago.** We always link each Request to your account and activity logs, and may use them to enforce our Terms, investigate abuse or fraud, protect users, resolve disputes, and comply with the law, court orders and lawful requests from authorities.

**3.6 Your controls.** You can close a Request at any time to stop new spots, switch "Share contact" on or off before posting, and withdraw your sharing consent in Settings > Privacy & data. Closing or withdrawing does not recall details already shared.

## 4. Chats

**4.1 Protection.** Messages are sent over encrypted connections (TLS) and stored on our servers with restricted, logged access. They are not end-to-end encrypted.

**4.2 Who can read them.** The people in the conversation. Our trust and safety team can read a conversation only when it is reported, when needed to investigate fraud, spam or abuse involving an account, or when the law, a court or an authorised agency requires it.

**4.3 Reports.** When you report a message, we keep a copy of it and the few messages before it with your report, so the review still works if the sender deletes them.

**4.4 Safety signals.** We also use information that is not message content, such as how many new conversations an account starts and the reports and blocks it receives, to detect spam and scams.

## 5. Automated processing and AI

**5.1 Matching.** Automated systems, including AI, suggest Requests, posts, people and communities and rank search results, using the data in section 2 (categories, location, text of posts, ratings, activity and your settings). We do not use religion, caste, ethnicity, sexual orientation, health or political opinion.

**5.2 Safety checks.** We automatically check text in posts, comments, Requests, Offers and profiles for abusive words, and check uploaded images and videos for nudity, offensive content and gore using Sightengine. Flagged content may be blocked, held for human review or labelled.

**5.3 Ask xivago.** Ask xivago is optional. Only after you tick the consent box, what you type and the public posts and profiles it looks up for you are sent to our AI provider, Anthropic (Claude) or Google (Gemini), to produce answers. They process it on our instructions, under contract, and do not use it to train their models. Conversations are stored in your account so you can see them, and deleted with your account. Please don't type passwords, OTPs, ID numbers, health or bank details. You can withdraw this consent in Settings > Privacy & data.

**5.4 No decisions with legal effect.** Our automated systems do not make decisions with legal or similarly significant effects on you without human involvement. If an automated check restricts your account or content, you can ask for human review through the Grievance Officer.

**5.5 Improving our services.** We may use public Content (public posts, profiles, Offers, Requests and ratings), aggregated or de-identified where practicable, to analyse and improve xivago. We never use chats, payment data or consent records for this. If you delete public Content, we stop using it for new analysis.

## 6. Marketing

**6.1** We send marketing (news, offers, events) by email, push or WhatsApp only if you tick the separate marketing box. It is never a condition of using xivago.

**6.2** You can withdraw at any time in Settings > Privacy & data, with the unsubscribe link in a marketing email, or by replying STOP where offered.

**6.3** Service messages (security, payments, replies, spots, reports, grievances, policy updates and the reminders the IT Rules require) are not marketing and continue while you hold an account.

**6.4** Marketing SMS and calls, if any, follow TRAI's customer preference regulations and your Do Not Disturb choices.

## 7. Cookies and similar technologies

**7.1** We use only strictly necessary cookies and local storage: to keep you signed in, secure your session, remember your consent choices and app settings (such as theme and layout), and prevent fraud. The Platform cannot work without them.

**7.2** We do not use analytics, advertising or cross-site tracking cookies, and the apps do not track you across other companies' apps. If we ever add analytics or marketing cookies, we will ask for your consent first with equal "Accept" and "Reject" choices.

## 8. Who we share personal data with

**8.1 We do not sell your personal data.** We share it only as below, and only as much as needed.

| Recipient | What | Why |
| --- | --- | --- |
| Other users | Your public profile, Offers, Request text (without your name), public posts, ratings you give | To run the Platform |
| Providers who take a spot on your Request | Your shared details (section 3.3) | With your consent, so they can respond |
| Razorpay (payments) | Payment details you enter, amount, contact for receipts | Process purchases and refunds |
| Hosting: our servers in India; Cloudflare (file storage and delivery) | Platform data and uploaded files | Storage and delivery |
| Google, Meta (Facebook, WhatsApp), Resend (email), Firebase and web push services | Name, contact details, message content of notifications and one-time codes | Sign-in and service messages, and marketing if you agreed |
| Sightengine | Uploaded images and video frames | Automated safety checks |
| Anthropic and Google (AI) | What you type into Ask xivago and the public posts it looks up | Only if you agreed (section 5.3) |
| Professional advisers (lawyers, auditors) | What their work needs | Advice and audits |
| Courts, police, regulators and government agencies | What they are lawfully entitled to | To comply with the law, court orders and lawful directions |
| A buyer of our business | Account and Platform data | Merger or sale, still bound by this policy |

**8.2 Our processors.** Every service provider that processes personal data for us does so only on our instructions under a written contract requiring security, confidentiality, deletion at the end of the service and prompt notice of breaches.

**8.3 Requests from authorities.** We check every request from an authority is lawful and proportionate before answering, and tell you where the law allows.

## 9. Consent and withdrawing it

**9.1 How we ask.** Where we rely on consent, we show a clear notice and an **unticked** checkbox or a deliberate action, separately for each purpose: Terms and Privacy Policy at sign-up, marketing, sharing your details on Requests, the provider declaration, Ask xivago, and precise location (your device's permission prompt).

**9.2 Records.** We record what you agreed to, the version of the notice, and when, so we can show your consent if needed.

**9.3 Withdrawing.** You can withdraw any optional consent as easily as you gave it in **Settings > Privacy & data**, or by writing to ${mail(CONTACTS.privacy)}. Withdrawing is free.

**9.4 What happens next.** We stop the processing that relied on that consent within a reasonable time and ask our processors to do the same, unless the law requires otherwise. Withdrawal does not affect what was done before. Some features need certain data: for example, withdrawing request-sharing consent means you cannot post new Requests, and withdrawing your acceptance of the Terms means closing your account. We tell you the effect before you confirm.

**9.5 Consent Managers.** When Consent Managers registered with the Data Protection Board of India become available, you may also use one to give, review and withdraw consent.

## 10. Processing without consent (legitimate uses)

The DPDP Act allows some processing without separate consent. We rely on it only to: process data you voluntarily gave us for a purpose (such as a support request); comply with the law, including the IT Rules and tax law; comply with court orders; respond to a medical emergency or a threat to someone's life or safety; and help during a disaster or breakdown of public order.

## 11. How long we keep data

| Personal data | How long |
| --- | --- |
| Account and profile | While your account is open. Erased when you delete your account, except as below |
| Inactive accounts | Erased after 3 years without sign-in, after at least 48 hours' notice so you can sign in and keep the account |
| Requests, Offers, posts and response-spot records | While your account is open, or until you delete them |
| Chat messages | While both people keep their accounts. Reported messages: 1 year after the report is closed |
| Ask xivago conversations | While your account is open, or until you delete them |
| Ratings | While the rated user's profile exists, unless removed earlier |
| Credit purchases, invoices, refunds and the credit ledger | 8 years, as Indian tax and company law requires (kept even after you delete your account) |
| Consent records and account deletion records | 8 years, to show we acted lawfully |
| Security, access and traffic logs | At least 1 year, as the DPDP Rules require; IP addresses in routine server logs no longer than needed for security |
| Content removed by moderation, and records of banned accounts | At least 180 days after removal, as the IT Rules require, or longer if lawfully required |
| Reports, grievances and support requests | 3 years after the matter is closed |
| Marketing choices | As long as needed to respect them |

**11.1 Backups.** Deleted data may stay in encrypted backups for up to 30 days before being overwritten, and is used only to restore the Platform after an incident.

## 12. Your rights

**12.1** Under the DPDP Act you have the right to:

1. **Access:** get a summary of the personal data we hold about you and how we use it, and the names of those we shared it with, including the providers who took a spot on your Requests. Use **Settings > Privacy & data > Download my data**.
2. **Correction and updating:** fix or complete your data, in Edit profile or by writing to us.
3. **Erasure:** delete your data where it is no longer needed or you withdraw consent, using **Delete account**, subject to the legal retention in section 11.
4. **Grievance redressal:** have your complaint handled promptly (section 16).
5. **Nomination:** name someone to exercise your rights if you die or become unable to. Use **Settings > Privacy & data > Nominee**.

**12.2 How.** Use Settings > Privacy & data, or write to ${mail(CONTACTS.privacy)}. It is free. If you can't use the app, see [Delete your account](/legal/delete-account).

**12.3 Checking it is you.** We may ask you to sign in or reply from your registered email or phone before acting, and ask only for what is needed.

**12.4 Response time.** We acknowledge within 24 hours and respond within 30 days, and in any case within the 90 days the DPDP Rules allow.

**12.5 When we can't fully agree.** If the law requires us to keep some data, or acting would reveal someone else's data, we will explain why and how to escalate.

## 13. Your duties

Section 15 of the DPDP Act asks you to follow the law, not impersonate anyone when giving personal data, not hide material information on identity documents, not file false or frivolous complaints, and give only authentic information when asking for correction or erasure. Breaking these duties can attract penalties under the Act.

## 14. Children

xivago is only for adults aged 18 and over, who confirm their age at sign-up. We do not knowingly collect children's data, and we do not track, profile or target advertising at children. If we learn we hold a child's data, we delete it promptly except what the law requires us to keep. Please tell us at ${mail(CONTACTS.privacy)} if you think a child is using xivago.

## 15. Security and breaches

**15.1 Safeguards.** We use encryption in transit (TLS), one-way hashing of passwords and transaction PINs, access limited to staff who need it, logging of access to personal data, regular security reviews, confidentiality duties for staff, and contracts requiring equal safeguards from our processors. No system is perfectly secure, so please use a strong, unique password.

**15.2 If a breach happens.** If a personal data breach affects you, we will tell you without delay, in plain language, through the app or your registered contact: what happened, when, the likely impact on you, what we are doing about it, what you can do, and how to contact us. We will tell the Data Protection Board of India without delay with a detailed report within 72 hours, and report the incident to CERT-In within 6 hours of noticing it where the CERT-In Directions apply.

## 16. Complaints

If you have a concern about your data, please contact the Grievance Officer (section 1.3). We acknowledge within 24 hours and resolve data complaints within 30 days (90 days at most). If you are not satisfied after using our process, you can complain to the **Data Protection Board of India**. If another user misuses your details, report them from the chat or profile, or email the Grievance Officer: we may suspend them and support you if you go to the police.

## 17. Where your data is stored

Our servers are in India. Some processors (such as Cloudflare, Google, Meta, Resend, Sightengine and Anthropic) may process limited data outside India to deliver their service. We transfer data outside India only as the DPDP Act permits, never to a country the Government of India has restricted, and under contracts that protect it to the standard in this policy.

## 18. Links to other services

Links shared on xivago (including by users) lead to services we don't control. This policy does not apply to them.

## 19. Changes to this policy

We may update this policy. The current version is always at xivago.com/legal/privacy, with a change log at [/legal](/legal). If a change materially affects how we use data you consented to, we will tell you in the app or by email before it applies and ask for fresh consent where the law requires.

## 20. Contact us

${contactsList()}
`;
}
