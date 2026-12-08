/*
 * File: lib/auth/auth.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Isaac Jenkins
 * Date: 2026-11-27 (roles added 2026-12-07)
 * Description: Full NextAuth setup for email and password log-in (the
 * Credentials provider). The input is the email and password typed on /login.
 * authorize() checks their format with Zod, looks the user up in the database,
 * rejects accounts that are turned off, and compares the password with the
 * stored bcrypt hash. Every failure returns the same null, so the form never
 * reveals whether an email exists. On success the output is the user's id,
 * name, email, role (ADMIN owner or STAFF employee) and ownerId (the salon
 * whose data they work on), which auth.config.ts copies into the session
 * cookie. It also exports auth(), signIn() and signOut() for the rest of the app.
 */
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { authConfig } from "./auth.config";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
        });

        // Same "null" for every failure so the form never reveals
        // whether an email exists.
        if (!user || !user.active) return null;

        const passwordOk = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash
        );
        if (!passwordOk) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          // Owners work on their own data; employees on their owner's.
          ownerId: user.salonOwnerId ?? user.id,
        };
      },
    }),
  ],
});
