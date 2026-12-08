/*
 * File: app/api/unsubscribe/route.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: One-click unsubscribe for inboxes. Reminder emails carry a
 * List-Unsubscribe header pointing here, so Gmail, Yahoo and others can show
 * their own "Unsubscribe" button next to the sender. Pressing it sends a
 * POST with ?c=<client id>&t=<signature>; if the signature is genuine
 * (lib/unsubscribe.ts), the client is opted out. A GET (someone opening this
 * address in a browser) changes nothing and redirects to the /unsubscribe
 * page, which asks them to confirm. Responses: 200 opted out, 400 bad link.
 */
import { NextResponse } from "next/server";
import { optOutClient, verifiedClientId } from "@/lib/unsubscribe";

export async function POST(request: Request) {
  const params = new URL(request.url).searchParams;
  const clientId = verifiedClientId(params.get("c"), params.get("t"));
  if (!clientId) return new NextResponse("This unsubscribe link isn't valid.", { status: 400 });

  await optOutClient(clientId);
  return new NextResponse("You've been unsubscribed from reminder emails.", { status: 200 });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  return NextResponse.redirect(new URL(`/unsubscribe${url.search}`, url.origin));
}
