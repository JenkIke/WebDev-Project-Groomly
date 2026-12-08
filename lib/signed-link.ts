/*
 * File: lib/signed-link.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: Signed links for emails, so a client can act on their own
 * data WITHOUT logging in: the "Opt out" link (lib/unsubscribe.ts) and the
 * "Cancel appointment" link (lib/cancel.ts). Inputs are a purpose (like
 * "unsubscribe" or "cancel") and a database id. The output is a token: an
 * HMAC-SHA256 signature of "purpose:id" made with AUTH_SECRET. Anyone can
 * read the id in a link, but without AUTH_SECRET nobody can make the
 * matching token, so changing the id in the URL makes the link invalid.
 * The purpose is mixed in so an opt-out token can't be reused to cancel.
 * Server-only (uses node:crypto and the secret).
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export type LinkPurpose = "unsubscribe" | "cancel";

/** The secret the signatures are made with. AUTH_SECRET is already set everywhere the app runs. */
function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is missing from .env");
  return value;
}

/**
 * The token for one id. The same purpose + id always gives the same token.
 * base64url makes it safe to put in a URL (no + / = characters).
 */
export function signId(purpose: LinkPurpose, id: string): string {
  return createHmac("sha256", secret()).update(`${purpose}:${id}`).digest("base64url");
}

/**
 * Reads the id and token from a link (or a form's hidden fields) and checks
 * them. Returns the id if the link is genuine, or null if it was changed,
 * cut short, or never came from us.
 */
export function verifiedId(purpose: LinkPurpose, id: unknown, token: unknown): string | null {
  if (typeof id !== "string" || typeof token !== "string") return null;
  if (!z.uuid().safeParse(id).success) return null; // database ids are UUIDs

  const expected = Buffer.from(signId(purpose, id));
  const given = Buffer.from(token);
  // timingSafeEqual compares in constant time, so an attacker can't guess
  // the token one character at a time by measuring how long the check takes.
  // It requires equal lengths, so check that first.
  return expected.length === given.length && timingSafeEqual(expected, given) ? id : null;
}
