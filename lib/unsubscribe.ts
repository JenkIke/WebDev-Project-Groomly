/*
 * File: lib/unsubscribe.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Builds and checks the "Opt out of these emails" links in
 * client reminder emails. The person clicking isn't signed in, so the link
 * itself has to prove it's real. Each link carries the client's id plus a
 * signature (an HMAC) made from that id and AUTH_SECRET. Only our server
 * knows AUTH_SECRET, so nobody can make a valid link for a different client
 * by changing the id in the URL. Inputs are a client id (and a token to
 * check); outputs are the token, a yes/no check, the two URLs an email
 * needs, and optOutClient(), which marks a client as opted out.
 * Server-only: it uses Node's crypto module, AUTH_SECRET and the database.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";

/** The secret the signatures are made with. AUTH_SECRET is already set everywhere the app runs. */
function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is missing from .env");
  return value;
}

/**
 * The signature for one client: the same id always gives the same token,
 * but without AUTH_SECRET it's impossible to work out.
 * "unsubscribe:" is mixed in so this token can't be reused for anything else.
 * base64url makes it safe to put in a URL (no + / = characters).
 */
export function unsubscribeToken(clientId: string): string {
  return createHmac("sha256", secret()).update(`unsubscribe:${clientId}`).digest("base64url");
}

/** True if the token in a link really belongs to this client id. */
export function isValidUnsubscribeToken(clientId: string, token: string): boolean {
  const expected = Buffer.from(unsubscribeToken(clientId));
  const given = Buffer.from(token);
  // timingSafeEqual compares in constant time, so an attacker can't guess
  // the token one character at a time by measuring how long the check takes.
  // It requires equal lengths, so check that first.
  return expected.length === given.length && timingSafeEqual(expected, given);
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
  if (typeof c !== "string" || typeof t !== "string") return null;
  if (!z.uuid().safeParse(c).success) return null; // database ids are UUIDs
  return isValidUnsubscribeToken(c, t) ? c : null;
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
