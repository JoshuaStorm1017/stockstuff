import { PrismaClient } from "../../generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { getDatabaseUrl } from "./env";

/**
 * Single shared Prisma client. Cached on `globalThis` in development so
 * hot-reload doesn't exhaust SQLite connections.
 */

declare global {
  var __stockstuffPrisma: PrismaClient | undefined;
}

function createClient() {
  const adapter = new PrismaBetterSqlite3({ url: getDatabaseUrl() });
  return new PrismaClient({ adapter });
}

export const prisma = globalThis.__stockstuffPrisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__stockstuffPrisma = prisma;
}
