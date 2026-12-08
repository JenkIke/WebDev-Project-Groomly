/*
 * File: app/unsubscribe/actions.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Server action behind the "Opt out" button on the public
 * /unsubscribe page. Its input is the submitted form, which carries the
 * client id (c) and the link's signature (t) as hidden fields. The person
 * clicking isn't signed in, so instead of a login check it verifies the
 * signature (lib/unsubscribe.ts) before changing anything. If the link is
 * genuine, the client is marked as opted out. Output is a redirect back to
 * the same page, which then shows the "You're opted out" message.
 */
"use server";

import { redirect } from "next/navigation";
import { optOutClient, unsubscribeToken, verifiedClientId } from "@/lib/unsubscribe";

export async function optOutAction(formData: FormData) {
  // The form can be edited in the browser, so never trust it: check the
  // signature here on the server, every time (Next.js forms guide).
  const clientId = verifiedClientId(formData.get("c"), formData.get("t"));
  if (!clientId) redirect("/unsubscribe"); // the page shows "This link isn't valid"

  await optOutClient(clientId);

  // Reload the page: it reads the database again and shows the confirmation
  const query = new URLSearchParams({ c: clientId, t: unsubscribeToken(clientId) });
  redirect(`/unsubscribe?${query}`);
}
