/*
 * File: components/AppShell.tsx
 * Author: Evgeny Kutepov
 * Edited by: Harderick Dhillon, Isaac Jenkins
 * Date: 2026-12-05
 * Description: Server side of the app layout, rendered around every page by
 * app/layout.tsx. Its input is the page content and the visitor's session
 * cookie. It reads the session on every request (never prerendered, because
 * each visitor's session is different), works out whether someone is signed
 * in and whether they are the salon owner (ADMIN), and passes both to
 * AppFrame. The output is the page wrapped in the sidebar and header for
 * signed-in users, or the bare page for signed-out visitors and public pages.
 */
import { connection } from "next/server";
import { auth } from "@/lib/auth/auth";
import { AppFrame } from "@/components/AppFrame";

/**
 * Server side of the app layout: checks if someone is signed in, then hands
 * the page to AppFrame, which adds the sidebar and header (except on public
 * pages like /unsubscribe, see PUBLIC_PAGES in AppFrame.tsx).
 */
export async function AppShell({ children }: { children: React.ReactNode }) {
  // connection() tells Next.js "run this on every request, don't prerender it".
  // The session is different for every visitor anyway, and auth() makes random
  // values that Next.js 16 refuses to bake into a prerendered page (that was
  // the red "1 Issue" badge: "unstable value crypto.getRandomValues()").
  await connection();
  const session = await auth();

  return (
    <AppFrame signedIn={Boolean(session)} isAdmin={session?.user?.role === "ADMIN"}>
      {children}
    </AppFrame>
  );
}
