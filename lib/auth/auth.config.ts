/*
 * File: lib/auth/auth.config.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Isaac Jenkins
 * Date: 2026-11-27 (owner-only pages added 2026-12-07)
 * Description: The edge-safe part of the NextAuth setup, loaded by proxy.ts on
 * every page request, so it must not import the database or bcrypt. The input
 * is the visitor's session cookie and the URL they asked for. The authorized()
 * callback decides what happens: signed-out visitors go to /login, signed-in
 * users skip /login and /signup, and employees (STAFF) asking for an
 * owner-only page (/admin/..., /settings) are sent to the dashboard. The jwt()
 * and session() callbacks copy the user's id, role and ownerId from the login
 * into the cookie and then into the session. The output is "allow", a
 * redirect, or the session object the app reads.
 */
import type { NextAuthConfig } from "next-auth";

// How long a login lasts. Change this one number to adjust it.
const SESSION_HOURS = 8; // roughly one work day

// Pages anyone can open without being logged in.
const PUBLIC_PATHS = ["/login", "/signup"];

// Pages only the salon owner (ADMIN) may open. Each page also checks with
// requireAdmin(), and each API route checks the role again (requireAdmin()
// in lib/api-helpers.ts), so this is just the first of three checks.
const ADMIN_PATHS = ["/admin", "/settings"];

function isAdminPath(pathname: string) {
  return ADMIN_PATHS.some((path) => pathname === path || pathname.startsWith(path + "/"));
}

export const authConfig = {
  pages: { signIn: "/login" },
  session: {
    strategy: "jwt", // required for the Credentials provider
    maxAge: 60 * 60 * SESSION_HOURS,
    updateAge: 60 * 60, // active users get their session extended hourly
  },
  providers: [], // real providers are added in auth.ts
  callbacks: {
    // Runs in proxy.ts on every request that matches its matcher.
    // true = allow, false = redirect to /login.
    authorized({ auth, request: { nextUrl } }) {
      const loggedIn = !!auth?.user;
      // API routes check the session themselves and answer 401 as JSON;
      // redirecting a fetch() to the login page would break the browser code.
      if (nextUrl.pathname.startsWith("/api/")) return true;
      // The email opt-out and cancel pages are for CLIENTS, who never have an
      // account. They protect themselves with signed links (lib/signed-link.ts).
      if (nextUrl.pathname === "/unsubscribe" || nextUrl.pathname === "/cancel") return true;
      if (PUBLIC_PATHS.includes(nextUrl.pathname)) {
        // Already signed in? Skip the login / sign-up pages.
        return loggedIn ? Response.redirect(new URL("/", nextUrl)) : true;
      }
      // Employees can't open owner-only pages: back to the dashboard.
      if (loggedIn && isAdminPath(nextUrl.pathname) && auth.user.role !== "ADMIN") {
        return Response.redirect(new URL("/", nextUrl));
      }
      return loggedIn;
    },
    // Copy id, role and ownerId from the user row into the token, then into the session.
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.ownerId = user.ownerId;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      session.user.ownerId = token.ownerId;
      return session;
    },
  },
} satisfies NextAuthConfig;
