/*
 * File: app/api/auth/[...nextauth]/route.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-11-27
 * Description: The NextAuth (Auth.js) API endpoint at /api/auth/*. It takes the requests
 * the login form and the session code send, such as signing in with
 * credentials, signing out and reading the current session. Processing is
 * done entirely by the GET and POST handlers exported from lib/auth/auth.ts,
 * which check the email and password and manage the session cookie. The
 * output is NextAuth's own JSON responses and redirects. This route is
 * public, because a visitor must reach it to log in at all.
 */
import { handlers } from "@/lib/auth/auth";

export const { GET, POST } = handlers;
