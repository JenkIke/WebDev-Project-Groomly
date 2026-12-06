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

  return <AppFrame signedIn={Boolean(session)}>{children}</AppFrame>;
}
