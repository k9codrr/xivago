import { createChatHandler } from "@/lib/concierge/chat-handler";
import { conciergeDeps } from "@/lib/concierge/server";

// Streams server-sent events; never cached, always on the Node runtime (Prisma, node:crypto).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = createChatHandler(conciergeDeps);
