/*
 * File: app/api/settings/test-email/route.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: The "Send test email" button at the bottom of the Settings
 * page. It sends the salon the email THEY get from Groomly: the daily
 * schedule (every night at 11:59 PM, listing the next day's appointments),
 * filled with made-up appointments (Luna, Max and Biscuit tomorrow), so they
 * can see how it looks and that it lands in their inbox, not spam. The
 * client reminder email is shown in the live preview on the same page.
 *
 * There's no input. The email ONLY goes to the salon's own address: the
 * saved "Send my schedule to" email, or their login email. The address is
 * read from the database, never from the request, so this can't be used to
 * email anyone else. It sends even if the daily schedule switch is off, so
 * they can try it before turning it on. Salon owner (ADMIN) only, like the
 * Settings page. Responses: 200 { sentTo }, 401 signed out, 403 not the
 * owner, 429 clicked again too soon, 500 Gmail failed.
 *
 * How to test: open /settings, click "Send test email", then check the inbox
 * shown in the green message (and the spam folder).
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { groomerDigestEmail } from "@/lib/email-templates";
import { sampleSchedule, TEST_SUBJECT_PREFIX } from "@/lib/settings";
import { testEmailWaitSeconds } from "@/lib/test-email-limit";
import { jsonError, requireAdmin, serverError } from "@/lib/api-helpers";

export async function POST() {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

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

    // The same email the nightly job sends (app/api/cron/groomer-digest),
    // with made-up appointments for tomorrow instead of real ones
    const schedule = sampleSchedule();
    const email = groomerDigestEmail(user.name, schedule, schedule[0].startTime);
    await sendEmail({ to, ...email, subject: TEST_SUBJECT_PREFIX + email.subject });

    return NextResponse.json({ sentTo: to });
  } catch (error) {
    return serverError("POST /api/settings/test-email", error);
  }
}
