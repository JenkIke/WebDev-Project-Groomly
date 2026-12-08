/*
 * File: app/api/settings/test-email/route.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: The "Send a test email" button at the bottom of the Settings
 * page. It sends the groomer a client reminder email built from what's on
 * the form right now (even before saving) with a made-up appointment
 * (Jordan Smith and Biscuit, tomorrow at 2 PM), so they can see how it
 * really looks and that it lands in their inbox, not spam.
 *
 * The input is the Settings form values, checked with settingsInputSchema.
 * The email ONLY goes to the groomer's own address: the saved "Send my
 * schedule to" email, or their login email. The address is read from the
 * database, never from the request, so this can't be used to email anyone
 * else. Salon owner (ADMIN) only, like the Settings page. Responses: 200
 * { sentTo }, 400 invalid form, 401 signed out, 403 not the owner, 429
 * clicked again too soon, 500 Gmail failed.
 *
 * How to test: open /settings, change some wording, click "Send test email",
 * then check the inbox shown in the green message (and the spam folder).
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { clientReminderEmail } from "@/lib/email-templates";
import { settingsInputSchema } from "@/lib/validation";
import { sampleAppointment, TEST_SUBJECT_PREFIX } from "@/lib/settings";
import { testEmailWaitSeconds } from "@/lib/test-email-limit";
import { jsonError, parseBody, requireAdmin, serverError } from "@/lib/api-helpers";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  // The form values, checked with the same rules as saving
  const parsed = await parseBody(request, settingsInputSchema);
  if ("response" in parsed) return parsed.response;

  try {
    // Who to send it to comes from the DATABASE, never from the request
    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: { name: true, email: true, notificationEmail: true },
    });
    if (!user) return jsonError(401, "You need to sign in.");
    const to = user.notificationEmail ?? user.email;

    const wait = testEmailWaitSeconds(auth.userId);
    if (wait > 0) return jsonError(429, `Please wait ${wait} seconds before sending another test email.`);

    const email = clientReminderEmail({
      ...sampleAppointment(), // made-up client, dog, time and services
      groomerName: user.name,
      settings: parsed.data, // the unsaved form values
      // No opt-out link: this goes to the groomer, not a client
    });
    await sendEmail({ to, ...email, subject: TEST_SUBJECT_PREFIX + email.subject });

    return NextResponse.json({ sentTo: to });
  } catch (error) {
    return serverError("POST /api/settings/test-email", error);
  }
}
