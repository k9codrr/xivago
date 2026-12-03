import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getMessaging, type MulticastMessage } from "firebase-admin/messaging";
import webpush from "web-push";
import { prisma } from "@slotbook/db";

/**
 * Push notification sender, shared by apps/web and apps/realtime.
 *
 * - ios / android tokens → Firebase Cloud Messaging (FCM relays to APNs on iOS).
 * - web tokens           → standard Web Push (VAPID), stored as subscription JSON.
 *
 * Like the WhatsApp notifications, push is supplementary: every function
 * here swallows its own errors and never throws to the caller. If the
 * relevant env vars are missing, that channel silently no-ops.
 *
 * Env:
 *   FIREBASE_SERVICE_ACCOUNT       service-account JSON (raw or base64)
 *   NEXT_PUBLIC_VAPID_PUBLIC_KEY   Web Push public key (also used by the client)
 *   VAPID_PRIVATE_KEY              Web Push private key
 *   VAPID_SUBJECT                  "mailto:..." or https URL identifying the sender
 */

export type PushPlatform = "ios" | "android" | "web";

/** Matches the opt-out keys stored in MetaAccountLink.notifPrefs. */
export type PushCategory =
  | "chatMessages" // new chat message
  | "slots" // a vendor took a slot on your demand
  | "follows" // new follower
  | "credits" // credits received / sent / purchased / granted / refunded
  | "social" // likes & comments on your posts, ratings
  | "following"; // someone you follow posted a demand or a post

export interface PushPayload {
  title: string;
  body: string;
  /** In-app path to open when the notification is tapped, e.g. "/chats/abc". */
  url?: string;
  /**
   * Groups/replaces related notifications (one per conversation, etc.).
   * Android `tag`, iOS `thread-id`, Web Push `tag`.
   */
  tag?: string;
  /** iOS: break through Focus / show prominently. Needs the Time Sensitive capability. */
  timeSensitive?: boolean;
  /** Opt-out preference this notification belongs to. */
  category?: PushCategory;
  /** Extra string data delivered to the app. */
  data?: Record<string, string>;
}

/** Android notification channel id — the app creates it with high importance. */
export const ANDROID_CHANNEL_ID = "xivago_default";

const INVALID_FCM_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

// ── Firebase ────────────────────────────────────────────────────────────────

let firebaseApp: App | null | undefined;

function getFirebase(): App | null {
  if (firebaseApp !== undefined) return firebaseApp;

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) return (firebaseApp = null);

  try {
    const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const account = JSON.parse(json) as { project_id: string; client_email: string; private_key: string };
    firebaseApp =
      getApps().find((a) => a.name === "slotbook-push") ??
      initializeApp(
        {
          credential: cert({
            projectId: account.project_id,
            clientEmail: account.client_email,
            privateKey: account.private_key.replace(/\\n/g, "\n"),
          }),
        },
        "slotbook-push",
      );
  } catch (err) {
    console.error("push: FIREBASE_SERVICE_ACCOUNT is invalid — native push disabled", err);
    firebaseApp = null;
  }
  return firebaseApp;
}

// ── Web Push ────────────────────────────────────────────────────────────────

let webPushReady: boolean | undefined;

function ensureWebPush(): boolean {
  if (webPushReady !== undefined) return webPushReady;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || process.env.NEXT_PUBLIC_APP_URL;
  if (!publicKey || !privateKey || !subject) return (webPushReady = false);
  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    webPushReady = true;
  } catch (err) {
    console.error("push: invalid VAPID config — web push disabled", err);
    webPushReady = false;
  }
  return webPushReady;
}

export function isPushConfigured(): boolean {
  return Boolean(getFirebase()) || ensureWebPush();
}

// ── Sending ─────────────────────────────────────────────────────────────────

function isOptedOut(notifPrefs: unknown, category: PushCategory | undefined): boolean {
  if (!category) return false;
  const prefs = (notifPrefs ?? {}) as Record<string, unknown>;
  return prefs[category] === false; // opt-out model: absent = enabled
}

async function sendFcm(tokens: string[], payload: PushPayload): Promise<string[]> {
  const app = getFirebase();
  if (!app || tokens.length === 0) return [];

  const data: Record<string, string> = { ...(payload.data ?? {}) };
  if (payload.url) data.url = payload.url;

  const message: MulticastMessage = {
    tokens,
    notification: { title: payload.title, body: payload.body },
    data,
    android: {
      priority: "high",
      notification: {
        channelId: ANDROID_CHANNEL_ID,
        sound: "default",
        visibility: "public",
        defaultVibrateTimings: true,
        ...(payload.tag ? { tag: payload.tag } : {}),
      },
    },
    apns: {
      headers: { "apns-priority": "10", "apns-push-type": "alert" },
      payload: {
        aps: {
          sound: "default",
          ...(payload.tag ? { threadId: payload.tag } : {}),
          ...(payload.timeSensitive ? { "interruption-level": "time-sensitive" } : {}),
        },
      },
    },
  };

  const invalid: string[] = [];
  // FCM caps multicast at 500 tokens per call.
  for (let i = 0; i < tokens.length; i += 500) {
    const chunk = tokens.slice(i, i + 500);
    const res = await getMessaging(app).sendEachForMulticast({ ...message, tokens: chunk });
    res.responses.forEach((r, idx) => {
      if (!r.success && r.error && INVALID_FCM_CODES.has(r.error.code)) invalid.push(chunk[idx]!);
    });
  }
  return invalid;
}

async function sendWeb(tokens: string[], payload: PushPayload): Promise<string[]> {
  if (!ensureWebPush() || tokens.length === 0) return [];

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? "/",
    tag: payload.tag,
  });

  const invalid: string[] = [];
  await Promise.all(
    tokens.map(async (token) => {
      try {
        const subscription = JSON.parse(token) as webpush.PushSubscription;
        await webpush.sendNotification(subscription, body, { TTL: 60 * 60 * 24, urgency: "high" });
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410 || err instanceof SyntaxError) invalid.push(token);
      }
    }),
  );
  return invalid;
}

/**
 * Send a push notification to every registered device of the given users.
 * Respects the per-user opt-out for `payload.category`, and prunes tokens
 * the push services report as dead. Never throws.
 */
export async function sendPushToUsers(userIds: string | string[], payload: PushPayload): Promise<void> {
  const ids = [...new Set(Array.isArray(userIds) ? userIds : [userIds])].filter(Boolean);
  if (ids.length === 0 || !isPushConfigured()) return;

  try {
    const devices = await prisma.deviceToken.findMany({
      where: {
        userId: { in: ids },
        user: { isBanned: false },
      },
      select: {
        token: true,
        platform: true,
        user: { select: { metaLink: { select: { notifPrefs: true } } } },
      },
    });

    const eligible = devices.filter((d) => !isOptedOut(d.user.metaLink?.notifPrefs, payload.category));
    const native = eligible.filter((d) => d.platform !== "web").map((d) => d.token);
    const web = eligible.filter((d) => d.platform === "web").map((d) => d.token);

    const [deadNative, deadWeb] = await Promise.all([
      sendFcm(native, payload).catch((err) => {
        console.error("push: FCM send failed (non-fatal)", err);
        return [] as string[];
      }),
      sendWeb(web, payload),
    ]);

    const dead = [...deadNative, ...deadWeb];
    if (dead.length > 0) {
      await prisma.deviceToken.deleteMany({ where: { token: { in: dead } } });
    }
  } catch (err) {
    console.error("push: sendPushToUsers failed (non-fatal)", err);
  }
}

// ── Email ───────────────────────────────────────────────────────────────────

export interface NotificationEmail {
  subject: string;
  /** Large heading inside the email. */
  heading: string;
  /** One or two short paragraphs (plain text; newlines become breaks). */
  body: string;
  /** In-app path (e.g. "/chats/abc") or absolute URL for the button. */
  url: string;
  ctaLabel?: string;
  /** Skipped when the user muted this category's notifications. */
  category?: PushCategory;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function appUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || "https://app.xivago.com").replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function isEmailNotificationConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

/**
 * Email a user about an in-app event (through Resend's HTTP API, so it works
 * from both apps without the SDK). Skips banned users, phone-signup placeholder
 * addresses, and users who muted `category`. Never throws.
 */
export async function sendEmailToUser(userId: string, mail: NotificationEmail): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true, isBanned: true, metaLink: { select: { notifPrefs: true } } },
    });
    if (!user?.email || user.isBanned) return;
    if (/^wa\+\d+@users\.slotbook\.in$/i.test(user.email)) return;
    if (isOptedOut(user.metaLink?.notifPrefs, mail.category)) return;

    const link = appUrl(mail.url);
    const cta = mail.ctaLabel ?? "Open Xivago";
    const greeting = user.name?.trim() ? `Hi ${user.name.trim().split(/\s+/)[0]},` : "Hi,";
    const paragraphs = mail.body
      .split(/\n+/)
      .map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:22px;color:#3a3a3c">${escapeHtml(p)}</p>`)
      .join("");
    const html = `<!doctype html><html><body style="margin:0;background:#f4f1ea;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="background:linear-gradient(135deg,#FFB547,#FF9933 55%,#F0700F);padding:20px 28px;font-size:22px;font-weight:800;font-style:italic;color:#ffffff">Xivago</td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 8px;font-size:14px;color:#8e8e93">${escapeHtml(greeting)}</p>
<h1 style="margin:0 0 14px;font-size:20px;line-height:27px;color:#1c1c1e">${escapeHtml(mail.heading)}</h1>
${paragraphs}
<a href="${escapeHtml(link)}" style="display:inline-block;margin-top:8px;background:#1c1c1e;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:12px">${escapeHtml(cta)}</a>
</td></tr>
<tr><td style="padding:0 28px 24px;font-size:12px;line-height:18px;color:#aeaeb2">You're getting this because of activity on your Xivago account. You can turn notification types off in Settings.</td></tr>
</table></td></tr></table></body></html>`;
    const text = `${greeting}\n\n${mail.heading}\n\n${mail.body}\n\n${cta}: ${link}`;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "xivago <onboarding@resend.dev>",
        to: user.email,
        subject: mail.subject,
        html,
        text,
      }),
    });
    if (!res.ok) console.error("email: Resend rejected the message (non-fatal)", res.status, await res.text().catch(() => ""));
  } catch (err) {
    console.error("email: sendEmailToUser failed (non-fatal)", err);
  }
}
