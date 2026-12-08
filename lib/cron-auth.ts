// File: lib/cron-auth.ts
// Author: Harderick Dhillon (STAX OVERFLOWERS)
// Date: 2026-12-05
//
// Shared security check for every /api/cron/* route.
// Vercel Cron sends the header "Authorization: Bearer <CRON_SECRET>" by itself
// when CRON_SECRET is set in the Vercel project's environment variables.
// Anyone else who finds the URL doesn't know the secret, so they get blocked.
//
// It lives in its own file so each cron route can reuse it. Fix or change it
// here once, instead of in every route.
export function isCronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  // If the secret is missing from .env, block everything. Otherwise the check
  // would compare against "Bearer undefined", which someone could guess.
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}
