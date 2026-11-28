import "dotenv/config";
import { PrismaClient, Prisma } from "../../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { logger } from "../utils/logger.js";

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
  // eslint-disable-next-line no-var
  var pgPoolGlobal: Pool | undefined;
}

const connectionString = process.env["DATABASE_URL"] || "";
const isDev = process.env["NODE_ENV"] === "development";

const pool =
  globalThis.pgPoolGlobal ??
  new Pool({
    connectionString,
    max: process.env["DB_POOL_MAX"] ? parseInt(process.env["DB_POOL_MAX"], 10) : 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 15_000,
  });

pool.on("error", (err) => {
  logger.error("Unexpected PostgreSQL pool error", { error: err.message });
});

const adapter = new PrismaPg(pool);

export const prisma =
  globalThis.prismaGlobal ??
  new PrismaClient({
    adapter,
    log: isDev
      ? [
          { emit: "event", level: "query" },
          { emit: "stdout", level: "warn" },
          { emit: "stdout", level: "error" },
        ]
      : [{ emit: "stdout", level: "error" }],
  });

if (isDev && !globalThis.prismaGlobal) {
  (prisma as any).$on("query", (e: { duration: number; query: string }) => {
    if (e.duration >= 200) {
      logger.warn("Slow database query detected", {
        durationMs: e.duration,
        query: e.query.slice(0, 200),
      });
    }
  });
}

if (process.env["NODE_ENV"] !== "production") {
  globalThis.prismaGlobal = prisma;
  globalThis.pgPoolGlobal = pool;
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
  await pool.end();
}

export { Prisma };
export default prisma;
