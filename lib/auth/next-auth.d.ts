/*
 * File: lib/auth/next-auth.d.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Isaac Jenkins, Evgeny Kutepov
 * Date: 2026-11-27 (roles added 2026-12-07)
 * Description: TypeScript type additions for NextAuth, so the rest of the app
 * knows what a Groomly session holds. It takes no input at run time; it only
 * tells the compiler about three extra fields on the user, the JWT and the
 * session. id is the signed-in person, role is ADMIN (salon owner) or STAFF
 * (employee), and ownerId is the salon whose data they work on (their own id
 * for an owner, their owner's id for an employee). The output is type safety:
 * code that reads session.user.role or session.user.ownerId compiles, and a
 * typo in those names is caught before the app runs.
 */
import type { DefaultSession } from "next-auth";

type Role = "ADMIN" | "STAFF";

declare module "next-auth" {
  interface User {
    role: Role;
    ownerId: string;
  }
  interface Session {
    user: { id: string; role: Role; ownerId: string } & DefaultSession["user"];
  }
}

// NextAuth v5 defines the JWT type in @auth/core, so the augmentation must
// target that module ("next-auth/jwt" re-exports it but cannot be augmented).
declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
    ownerId: string;
  }
}
