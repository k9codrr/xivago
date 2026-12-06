/**
 * First-run guide: welcome intro (demo clips), the spotlight tour on Home, and
 * the "Map of xivago" page (/guide). Everything here is copy + a tiny
 * localStorage store, so it works the same in the browser and the app shell.
 *
 * One time each: the intro and tour mark themselves done on finish OR skip.
 * Settings › Help › "Replay the tour" and /guide clear the flags.
 */

export type DemoId =
  "post" | "respond" | "concierge" | "chat" | "verify" | "credits";

/**
 * Real screen recordings, if you have them: drop an .mp4 in apps/web/public/demos
 * and point its id here (e.g. post: "/demos/post.mp4"). Without one, the clip is
 * an animated mock of the same screen drawn in code.
 */
export const DEMO_VIDEOS: Partial<Record<DemoId, string>> = {};

// ── One-time flags ───────────────────────────────────────────────────────

const INTRO_KEY = "xv_guide_intro_v1";
const TOUR_KEY = "xv_guide_tour_v1";
export const START_TOUR_EVENT = "xv:start-tour";
export const OPEN_INTRO_EVENT = "xv:open-intro";
/** sessionStorage hand-off from /guide: "play the intro / tour when Home shows". */
export const PENDING_TOUR_KEY = "xv_guide_pending";

function read(key: string): boolean {
  try {
    return localStorage.getItem(key) === "done";
  } catch {
    return true; // storage blocked: don't nag on every visit
  }
}
function write(key: string, done: boolean) {
  try {
    if (done) localStorage.setItem(key, "done");
    else localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export const introDone = () => read(INTRO_KEY);
export const tourDone = () => read(TOUR_KEY);
export const markIntroDone = () => write(INTRO_KEY, true);
export const markTourDone = () => write(TOUR_KEY, true);

/** Forget both flags; the next Home visit replays the intro, then the tour. */
export function resetGuide() {
  write(INTRO_KEY, false);
  write(TOUR_KEY, false);
}

// ── Welcome intro (shown once, before the tour) ──────────────────────────

export interface IntroSlide {
  demo: DemoId;
  title: string;
  body: string;
}

export const INTRO_SLIDES: IntroSlide[] = [
  {
    demo: "post",
    title: "Say what you need",
    body: "Post a request in a few taps: pick a category, set your budget and how many providers can reply. Post anonymously if you like.",
  },
  {
    demo: "respond",
    title: "Providers come to you",
    body: "Verified providers take one of the limited response spots on your request, so you get a few serious replies instead of spam.",
  },
  {
    demo: "concierge",
    title: "Or just ask xivago",
    body: "Type what you're looking for in English, Hindi or Hinglish. xivago finds matching people and posts, or writes the request for you.",
  },
  {
    demo: "chat",
    title: "Talk and agree in chat",
    body: "Every reply opens a private chat. Check the provider's profile and credentials, agree the details, and keep payments on xivago.",
  },
  {
    demo: "credits",
    title: "Credits keep it fair",
    body: "Posting and taking response spots cost a few credits (1 credit = ₹1). Earn free credits from Spin & Win and by inviting friends.",
  },
];

// ── Spotlight tour on Home ───────────────────────────────────────────────

export interface TourStep {
  id: string;
  /** CSS selectors tried in order; the first visible match is highlighted. Steps with no match are skipped. */
  target: string[];
  title: string;
  what: string;
  how: string;
  why: string;
}

const navTab = (href: string) => [
  `nav[aria-label="Primary"] a[href="${href}"]`,
  `nav a[href="${href}"]`,
];

export const TOUR_STEPS: TourStep[] = [
  {
    id: "search",
    target: ['button[aria-label="Search"]'],
    title: "Search",
    what: "Find people, requests and offers.",
    how: "Tap and type a skill, a need or a name.",
    why: "It's the quickest way to reach the right person.",
  },
  {
    id: "categories",
    target: ['[data-tour="categories"]'],
    title: "Categories",
    what: "Every kind of service, from tutors to lawyers.",
    how: "Tap a category to filter Home to it. Tap Show all to reset.",
    why: "Browse when you're not sure what to search for.",
  },
  {
    id: "concierge",
    target: ['[data-tour="concierge"]'],
    title: "Ask xivago",
    what: "An assistant that knows the whole platform.",
    how: "Describe what you need in your own words, in any language you like.",
    why: "It finds matches or drafts your request, so you don't fill in forms yourself.",
  },
  {
    id: "post",
    target: ['[data-tour="post"]'],
    title: "Post",
    what: "Create a request (you need something) or an offer (you provide something).",
    how: "Tap +, follow the steps and review before posting. It costs a few credits.",
    why: "Providers come to you instead of you chasing them.",
  },
  {
    id: "feed",
    target: navTab("/forum"),
    title: "Feed",
    what: "Posts, questions and updates from the community.",
    how: "Scroll, like, comment, or ask your own question.",
    why: "Learn from others and get noticed for what you know.",
  },
  {
    id: "explore",
    target: navTab("/explore"),
    title: "Explore",
    what: "People, communities and reels near you.",
    how: "Swipe through or filter by distance and category.",
    why: "Discover providers you didn't know to search for.",
  },
  {
    id: "chats",
    target: navTab("/chats"),
    title: "Chats",
    what: "Your private conversations.",
    how: "A chat opens when a provider takes a spot or you message someone.",
    why: "Agree the details here. Never pay advance fees outside xivago.",
  },
  {
    id: "profile",
    target: navTab("/profile"),
    title: "Profile",
    what: "Your posts, credits wallet, verification and QR code.",
    how: "Tap to edit your profile or get ID verified with DigiLocker.",
    why: "A complete, verified profile gets more replies.",
  },
  {
    id: "menu",
    target: ['[data-tour="menu"]'],
    title: "Menu",
    what: "Credits, Spin & Win, Refer & Earn, Settings and this guide.",
    how: "Tap here any time. Open “How xivago works” to see this again.",
    why: "Everything that isn't on Home lives here.",
  },
];

// ── Map of xivago (/guide) ───────────────────────────────────────────────

export interface MapArea {
  id: string;
  title: string;
  href: string;
  demo?: DemoId;
  what: string;
  how: string[];
  why: string;
}

export interface MapSection {
  title: string;
  areas: MapArea[];
}

export const PLATFORM_MAP: MapSection[] = [
  {
    title: "Get what you need",
    areas: [
      {
        id: "post",
        title: "Post a request",
        href: "/post",
        demo: "post",
        what: "Tell providers what you need, your budget and your city.",
        how: [
          "Tap + and choose Request.",
          "Pick the category, describe the job, set a budget.",
          "Choose how many response spots (how many providers can reply).",
          "Review, post anonymously if you want, and post.",
        ],
        why: "A few verified providers reply to you, instead of you calling around.",
      },
      {
        id: "concierge",
        title: "Ask xivago",
        href: "/assistant",
        demo: "concierge",
        what: "Chat with an assistant that searches and posts for you.",
        how: [
          "Type what you need, e.g. “home tutor for class 10 in Noida”.",
          "Pick from the matches, or let it draft a request.",
          "Check the draft and confirm to post.",
        ],
        why: "The fastest way from “I need…” to the right person.",
      },
      {
        id: "search",
        title: "Search and categories",
        href: "/search",
        what: "Find people, requests and offers by skill, need or name.",
        how: [
          "Tap the search button on Home.",
          "Or browse a category from the Home row.",
        ],
        why: "Useful when you already know what you're looking for.",
      },
    ],
  },
  {
    title: "Offer your services",
    areas: [
      {
        id: "respond",
        title: "Take a response spot",
        href: "/",
        demo: "respond",
        what: "Reply to a request that matches your work.",
        how: [
          "Open a request on Home or Explore.",
          "Tap “Take a response spot” (costs a few credits).",
          "A chat with the person who posted it opens.",
        ],
        why: "Spots are limited, so every reply is seen.",
      },
      {
        id: "offer",
        title: "Post an offer",
        href: "/post",
        what: "List a service you provide, with your price.",
        how: [
          "Tap + and choose Offer.",
          "Describe the service, price and where you work.",
        ],
        why: "People looking for that service find you directly.",
      },
      {
        id: "verify",
        title: "Get ID verified",
        href: "/profile",
        demo: "verify",
        what: "Confirm you're a real person with DigiLocker.",
        how: [
          "Open your profile and tap Get verified.",
          "Sign in to DigiLocker with your Aadhaar-linked mobile.",
          "Come back with the ID verified badge.",
        ],
        why: "You need it to post, and verified people get more replies.",
      },
    ],
  },
  {
    title: "Talk and stay safe",
    areas: [
      {
        id: "chats",
        title: "Chats",
        href: "/chats",
        demo: "chat",
        what: "Private conversations with people you deal with.",
        how: [
          "Open from the Chats tab.",
          "Agree price and timing, share files.",
        ],
        why: "Keep everything in one place. Never share OTPs or pay advance fees outside xivago.",
      },
      {
        id: "profiles",
        title: "Profiles and ratings",
        href: "/explore",
        what: "Each provider's work, credentials and ratings.",
        how: [
          "Tap a name or photo to open a profile.",
          "Check credentials yourself before you hire.",
        ],
        why: "Ratings come only from real interactions on xivago.",
      },
    ],
  },
  {
    title: "Community",
    areas: [
      {
        id: "feed",
        title: "Feed",
        href: "/forum",
        what: "Posts, questions and updates from people on xivago.",
        how: ["Open the Feed tab.", "Like, comment, or post your own."],
        why: "Get answers and show what you know.",
      },
      {
        id: "explore",
        title: "Explore",
        href: "/explore",
        what: "People, communities and reels near you.",
        how: ["Open the Explore tab.", "Filter by distance or category."],
        why: "Find providers you didn't know to look for.",
      },
    ],
  },
  {
    title: "Credits and rewards",
    areas: [
      {
        id: "credits",
        title: "Credits",
        href: "/credits",
        demo: "credits",
        what: "The wallet you use to post and take response spots. 1 credit = ₹1.",
        how: [
          "Open Credits from the menu.",
          "Pick a pack and pay with UPI or card.",
          "Refund unspent purchased credits any time.",
        ],
        why: "Small costs keep posts and replies serious.",
      },
      {
        id: "spin",
        title: "Spin & Win",
        href: "/spin",
        what: "A free spin every two weeks for reward credits.",
        how: ["Open Spin & Win from the menu.", "Tap Spin now."],
        why: "Free credits to try xivago.",
      },
      {
        id: "invite",
        title: "Refer & Earn",
        href: "/invite",
        what: "Reward credits for you and a friend who joins.",
        how: [
          "Share your code or link.",
          "Your friend enters it when they sign up.",
        ],
        why: "Bring the people you trust.",
      },
    ],
  },
];
