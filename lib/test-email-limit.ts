/*
 * File: lib/test-email-limit.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: A simple "slow down" check for the test email buttons, so a
 * double click (or someone clicking over and over) can't send a pile of
 * emails. Gmail only allows about 500 emails a day, and the real reminders
 * need those. Each account may send one test every 30 seconds.
 *
 * Note: the times are kept in the server's memory, so they reset when the
 * server restarts, and each Vercel server keeps its own list. That's fine for
 * stopping accidental repeats, which is all this is for.
 */

const COOLDOWN_MS = 30_000; // 30 seconds

// userId -> when they last sent a test email (milliseconds since 1970)
const lastSent = new Map<string, number>();

/**
 * Returns how many seconds the user still has to wait, or 0 if they can send
 * now. When it returns 0 it also records this send.
 */
export function testEmailWaitSeconds(userId: string): number {
  const now = Date.now();
  const last = lastSent.get(userId) ?? 0;
  const waitMs = last + COOLDOWN_MS - now;
  if (waitMs > 0) return Math.ceil(waitMs / 1000);
  lastSent.set(userId, now);
  return 0;
}
