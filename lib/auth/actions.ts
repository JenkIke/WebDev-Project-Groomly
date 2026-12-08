/*
 * File: lib/auth/actions.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-11-27
 * Description: Server actions for authentication that the browser can call. It holds
 * signOutAction, used by the Sign out button in the sidebar. It takes no
 * input. Processing is a call to NextAuth's signOut(), which clears the
 * session cookie. The output is a redirect to /login.
 */
"use server";

import { signOut } from "@/lib/auth/auth";

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}