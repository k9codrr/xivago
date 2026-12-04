import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { LlmContentBlock, LlmMessage } from "@/lib/concierge/llm/types";
import type { ConversationStore } from "@/lib/concierge/store";

function json(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export const prismaConversationStore: ConversationStore = {
  async open(userId, conversationId, title) {
    if (conversationId) {
      const found = await prisma.conciergeConversation.findFirst({ where: { id: conversationId, userId }, select: { id: true } });
      return found;
    }
    return prisma.conciergeConversation.create({ data: { userId, title: title || null }, select: { id: true } });
  },

  async history(conversationId) {
    const rows = await prisma.conciergeMessage.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { role: true, content: true },
    });
    const messages: LlmMessage[] = rows.map((r) => ({
      role: r.role === "assistant" ? "assistant" : "user",
      // Written by append() below from the model's own content blocks.
      content: r.content as unknown as string | LlmContentBlock[],
    }));
    const userTurns = rows.filter((r) => r.role === "user" && typeof r.content === "string").length;
    return { messages, userTurns };
  },

  async append(conversationId, messages) {
    // Explicit, increasing timestamps keep the replay order exact.
    const base = Date.now();
    const created = await prisma.$transaction([
      ...messages.map((m, i) =>
        prisma.conciergeMessage.create({
          data: {
            conversationId,
            role: m.role,
            content: json(m.content),
            uiParts: json(m.uiParts),
            inputTokens: m.inputTokens ?? null,
            outputTokens: m.outputTokens ?? null,
            createdAt: new Date(base + i),
          },
          select: { id: true },
        }),
      ),
      prisma.conciergeConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() }, select: { id: true } }),
    ]);
    const last = created[messages.length - 1];
    return last?.id ?? conversationId;
  },

  list(userId) {
    return prisma.conciergeConversation.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, updatedAt: true },
      take: 30,
    });
  },

  async rows(userId, conversationId) {
    const convo = await prisma.conciergeConversation.findFirst({ where: { id: conversationId, userId }, select: { id: true } });
    if (!convo) return null;
    return prisma.conciergeMessage.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, role: true, content: true, uiParts: true, createdAt: true },
    });
  },

  async clear(userId) {
    const res = await prisma.conciergeConversation.deleteMany({ where: { userId } });
    return res.count;
  },
};
