Xivago soft launch and distribution checklist
Dec 16, 2026 · Xivago
This is version 1 of the soft launch checklist for Xivago: tick items as they are done, and fix 
anything marked (guess).
What is known so far: Xivago is an app where people can post anonymously, and a 
provider can buy a spot on the platform. Everything else here (platforms, countries, ages, 
business model details) is an assumption until confirmed. The open questions at the end 
list what is needed to replace each guess.
Required policies and disclaimers
The biggest launch risk is Apple guideline 1.2: since 6 Feb 2026 it says apps used mainly 
for "random or anonymous chat" do not belong on the App Store and may be removed 
without notice (App Review Guidelines, 9to5Mac). Anonymous posting is not the same as 
anonymous chat, so the listing, review notes and moderation tools should make that 
difference clear.
Moderation features both stores expect
Filter for objectionable content before it is posted (word filter at minimum)
Report button on every post, with a stated response time (guess: within 24 hours)
Block a user, which works even when the user is anonymous (block by device or 
hidden account id)
Published contact details inside the app and on the website
Written plan for who reviews reports, and how fast, during the soft launch
Documents to publish
Terms of service: who may post, banned content, how providers' spots work, account 
suspension
Community guidelines in plain words, linked from the post screen
Privacy policy (see the privacy section), linked in the app and both store listings
Provider terms: what a spot includes, price, renewal, refunds, and that buying a spot 
does not let a provider remove honest posts (guess)
1 / 6
Disclaimer that posts are users' opinions, not Xivago's, and are not checked for 
accuracy
Notice and takedown route for defamation and copyright complaints from providers 
or third parties
Account or data deletion inside the app if the app creates accounts (Apple 5.1.1(v)); 
Google Play also needs a web link for deletion requests
Age rules
Set a minimum age in the terms (guess: 18+, or 13+ with filtered content)
US state app store age laws: Texas is being enforced during an appeal, Alabama starts 
1 Jan 2027, Utah 6 May 2027 and Louisiana 1 Jul 2027. Developers must read the 
store's age signal, get parental consent for minors and delete that data after use 
(Wiley, Jun 2026). This matters only if the soft launch includes the US.
Use Apple's Declared Age Range and Google Play's age signals if minors can sign up
Ask a lawyer to review the terms, provider terms and defamation process before 
public launch
Privacy for anonymous posting
Posts stay anonymous to the public, but Xivago still holds some data (device ids, IP 
addresses, any account), and the privacy policy must say so plainly. (guess: posters are 
anonymous to the public and to providers, but Xivago can link posts to a device or 
account for moderation)
What the privacy policy must cover
What is collected for posters: post text, device id, IP address, approximate location, 
any account email
What is collected for providers: business name, contact details, payment details (held 
by the payment provider)
Why each item is kept (moderation, abuse prevention, billing) and for how long
Who it is shared with: hosting, analytics, payment provider, and law enforcement 
when legally required
That "anonymous" means hidden from other users, not untraceable, and when Xivago 
would disclose a poster's identity (court order, threat of harm)
How users ask for their data or for deletion, and how they withdraw consent
2 / 6
Apple requires this link in the store metadata and inside the app (5.1.1(i))
What changes when a provider buys a spot
Decide what a provider sees after buying: replies to posts, post stats, or nothing 
about posters (guess: stats and replies only, never poster identity)
State in the provider terms and the privacy policy that buying a spot never reveals 
who posted
If a provider can reply publicly, say whether that reply is tied to their business name
Existing anonymous posts about a provider stay as they are after the purchase 
(guess)
Build checks before launch
Strip location and camera data (EXIF) from any uploaded photos
Analytics and crash tools set to not collect more than the Data safety form and Apple 
label declare
Tracking consent prompt (Apple ATT) only if Xivago tracks users across other apps; 
otherwise skip it
Short retention for IP logs (guess: 90 days)
If the soft launch country is in the EU or UK: GDPR basis for each data use, cookie 
consent on the website, and the EU Digital Services Act notice and appeal process for 
removed posts
Store listings
Plan for Google Play's testing rule first: it adds at least 14 days before a new personal 
account can publish to production. (guess: Xivago ships on both iOS and Android)
Accounts and setup
Apple Developer Program account active, with the legal entity name that should show 
as the seller
Google Play Console account active; note if it is a personal account made after 13 Nov 
2023
If it is personal: closed test with at least 12 testers opted in for 14 days in a row, then 
apply for production access (Google Play Help). Testers who drop out early do not 
count, and Google asks how testers used the features.
3 / 6
TestFlight group for iOS beta testers
Support email and support web page live (both stores ask for them)
Listing content
App name, subtitle (iOS) and short description (Android)
Full description that says what posts are, who providers are, and how a provider spot 
works
Keywords (iOS) and category (guess: Social Networking or Lifestyle)
Screenshots for each required device size, with no real user posts or names in them
App icon and Play feature graphic; Apple requires icons and screenshots to suit a 4+ 
audience even if the app is rated higher (guideline 2.3.8)
Age rating questionnaire answered honestly in both stores; user-generated content 
usually raises the rating
Privacy policy URL in both listings
Apple privacy "nutrition label" and Google Play Data safety form, matching what the 
app really collects
Demo account or review notes for Apple, explaining how to see posts, report and 
block
Pricing and in-app purchase setup if providers buy spots inside the app (guess: 
providers pay outside the app, on the web)
Soft launch scope
Pick soft launch countries and limit availability to them in both stores (guess: one 
country first)
Decide whether the soft launch is public or invite-only (TestFlight and Play closed or 
open testing)
Launch channels and timing
A soft launch needs about 5 to 6 weeks from a finished build to a public listing, mostly 
because of Google Play's 14-day closed test. No launch date is set yet, so the plan counts 
weeks from the day the build is ready (week 0). (guess)
1. Week 0: closed test starts. Upload to TestFlight and a Play closed test. Recruit 15 to 
20 testers so at least 12 stay for 14 days.
4 / 6
2. Weeks 0 to 2: fix and moderate. Seed real posts with testers, test reporting and 
blocking, and write the review notes for Apple.
3. Week 2: submit for review. Apply for Play production access and submit to App Store 
review. Allow a few days for each, and longer if Apple asks about guideline 1.2.
4. Week 3: soft launch. Release in the chosen country only. Turn on analytics for installs, 
posts per user, reports and day-7 retention.
5. Weeks 3 to 6: learn. Approach the first providers about spots once there are enough 
posts to show them (guess: 50+ posts in their area or category).
6. Week 6 or later: wider launch. Add countries when retention and moderation load 
look healthy.
Avoid releasing over 23 Dec to 2 Jan: store reviews can be slower over the holidays and 
attention is low (guess, not checked).
Channels
Landing page with store badges, a short explainer and a provider sign-up form
Social accounts: one or two platforms where the target users already are (guess: 
Instagram and TikTok)
Local communities and forums related to the providers Xivago covers
Direct outreach to a short list of providers for the first paid spots
Product Hunt or similar only at the wider launch, not the soft launch
Press kit: logo, screenshots, one-paragraph description, contact email
Small paid test (for example Apple Search Ads) only after day-7 retention is known
Open questions for Xivago
These answers replace the guesses above; the first three change the most.
What exactly do users do: write posts or reviews about providers, chat with each 
other, or both? (decides the Apple 1.2 risk)
Who counts as a "provider", and what does a bought spot give them?
Which country or countries for the soft launch, and a target date?
iOS, Android, or both? Is the Play account personal or organisation, and when was it 
made?
Do posters need an account, or can they post with no sign-up at all?
Minimum age for users?
5 / 6
How do providers pay: in the app, or on a website?
Which company or person is the legal publisher in the stores?
Do you already have a privacy policy, terms, website or support email?
Who will handle reports and moderation during the soft launch?
Sources
Checked 16 Dec 2026.
• 
• 
• 
• 
Apple App Review Guidelines (1.2, 2.3.8, 5.1.1)
9to5Mac: Apple adds random or anonymous chat to 1.2
Google Play Console Help: testing requirements for new personal accounts
Wiley: State App Store Accountability Acts, June 2026
6 / 6