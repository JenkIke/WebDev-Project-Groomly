/*
 * File: prisma7.config.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-11-26
 * Description: Prisma 7 configuration, used by every Prisma command (npx prisma generate,
 * migrate and db seed with --config prisma7.config.ts). Its input is
 * DIRECT_URL from .env, the unpooled Neon connection string, which
 * migrations need. It tells Prisma where the schema (prisma/schema.prisma)
 * and the migrations folder are, and which command seeds the database (tsx
 * prisma/seed.ts). The output is the config object Prisma reads. The app
 * itself connects with DATABASE_URL instead (lib/db.ts). npm install runs
 * "prisma generate" (the postinstall script), which doesn't need a database,
 * so a missing DIRECT_URL is allowed there; migrate commands still need it.
 */
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // process.env instead of Prisma's env() helper: env() throws when the
  // variable is missing, which would break "prisma generate" during the Vercel
  // build. Generate never connects, so an empty URL is fine there.
  datasource: { url: process.env.DIRECT_URL ?? "" },
});