/*
 * File: lib/unsubscribe.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Builds and checks the "Opt out of these emails" links in
 * client reminder emails. The person clicking isn't signed in, so the link
 * itself has to prove it's real. Each link carries the client's id plus a
 * signature (an HMAC) made from that id and AUTH_SECRET. Only our server
 * knows AUTH_SECRET, so nobody can make a valid link for a different client
 * by changing the id in the URL (the signing is in lib/signed-link.ts).
 * Inputs are a client id (and a token to check); outputs are the token, the
 * checked id, the two URLs an email needs, and optOutClient(), which marks a
 * client as opted out.
 * Server-only: it uses Node's crypto module, AUTH_SECRET and the database.
 */
import { prisma } from "@/lib/db";
import { signId, verifiedId } from "@/lib/signed-link";

// The signing itself lives in lib/signed-link.ts (shared with the cancel
// link). Tokens are the same as before, so old emails' links still work.

/** The signature for one client's opt-out link. */
export function unsubscribeToken(clientId: string): string {
  return signId("unsubscribe", clientId);
}

/**
 * The two links a reminder email needs, for one client.
 * `origin` is the website's address, e.g. "https://groomly.vercel.app"
 * (taken from the incoming request, so it's right locally and when deployed).
 *
 * - page:     the "Opt out" link in the email footer. Opens a page with a
 *             confirm button (it doesn't opt out on its own, because email
 *             apps and spam scanners often open links automatically).
 * - oneClick: for the List-Unsubscribe email header. Gmail and others show
 *             their own "Unsubscribe" button next to the sender, which POSTs here.
 */
export function unsubscribeUrls(origin: string, clientId: string) {
  const query = new URLSearchParams({ c: clientId, t: unsubscribeToken(clientId) });
  return {
    page: `${origin}/unsubscribe?${query}`,
    oneClick: `${origin}/api/unsubscribe?${query}`,
  };
}

/**
 * Reads ?c=<client id>&t=<token> from a link and checks it.
 * Returns the client id if the link is genuine, or null if it was changed,
 * cut short, or never came from us. Works with URLSearchParams or FormData.
 */
export function verifiedClientId(c: unknown, t: unknown): string | null {
  return verifiedId("unsubscribe", c, t);
}

/**
 * Opts a client out of reminder emails. Used by the opt-out page and the
 * inbox's one-click button. `emailOptOut: false` in the where means clicking
 * twice keeps the date of the FIRST opt-out instead of overwriting it.
 */
export async function optOutClient(clientId: string) {
  await prisma.client.updateMany({
    where: { id: clientId, emailOptOut: false },
    data: { emailOptOut: true, emailOptOutAt: new Date() },
  });
}
