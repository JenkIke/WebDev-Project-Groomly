/*
 * File: lib/db.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-11-26
 * Description: Creates the single Prisma database client the whole app shares. Its input
 * is DATABASE_URL from .env, the pooled connection string for the Neon
 * Postgres database. It connects through Neon's serverless adapter, which
 * pools connections, so many requests at once (10-20 users) don't each open
 * a new database connection. During development the client is kept on
 * globalThis so hot reloading doesn't create a new one on every save. The
 * output is the exported prisma object every API route uses.
 */
import { PrismaClient } from "@/lib/generated/prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! });

const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient({ adapter });
if (process.env.NODE_ENV !== "production") g.prisma = prisma;