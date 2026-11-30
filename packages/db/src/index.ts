import { PrismaClient } from "@prisma/client";

/**
 * Prisma client singleton.
 *
 * Next.js dev mode hot-reloads modules, which would otherwise create a new
 * PrismaClient (and a new connection pool) on every file save. We stash the
 * instance on `globalThis` in non-production so it survives HMR.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Prisma's default pool is (CPU cores * 2 + 1) connections with a 10s wait,
 * which on a 1-2 vCPU VPS is 3-5 connections: a handful of quick taps queue
 * every request behind each other and then fail with "Timed out fetching a
 * new connection from the connection pool". Give it a sane default unless
 * the DATABASE_URL already sets its own.
 */
function databaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (!url.searchParams.has("connection_limit")) url.searchParams.set("connection_limit", "15");
    if (!url.searchParams.has("pool_timeout")) url.searchParams.set("pool_timeout", "20");
    if (!url.searchParams.has("connect_timeout")) url.searchParams.set("connect_timeout", "15");
    return url.toString();
  } catch {
    return raw;
  }
}

const url = databaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(url ? { datasources: { db: { url } } } : {}),
    log:
      process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["error"],
  });

// Always reuse one client per process (dev HMR and prod alike).
globalForPrisma.prisma = prisma;

export * from "@prisma/client";
export { Prisma } from "@prisma/client";
export * from "./credits";
export * from "./service-categories";
export * from "./quota";
export * from "./subscription";
export * from "./ratings";
export * from "./username";
