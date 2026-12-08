/*
 * File: lib/auth/session.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Isaac Jenkins
 * Date: 2026-11-27 (admin check added 2026-12-07)
 * Description: Helpers that read the signed-in user's session on the server.
 * The input is the session cookie NextAuth reads through auth(). requireUser()
 * is for pages: it returns the user, or redirects a signed-out visitor to
 * /login. requireAdmin() does the same, then sends an employee (STAFF) back to
 * the dashboard, so owner-only pages never render for them. getUserId() is for
 * code that only needs the id and handles "signed out" itself. API routes use
 * requireAccount() in lib/api-helpers.ts instead, which also checks the
 * database.
 */
import { redirect } from "next/navigation";
import { auth } from "./auth";

// ---- Pages and server components ----

/** Returns the logged-in user, or sends the visitor to /login. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session.user;
}

/** Like requireUser(), but employees (STAFF) are sent to the dashboard. */
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/");
  return user;
}

// ---- Anything that handles "signed out" itself ----

/** Returns the signed-in user's id, or null. */
export async function getUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}
