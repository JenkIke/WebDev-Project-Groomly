// File: app/api/cron/reminders/route.ts
// Author: Harderick Dhillon (STAX OVERFLOWERS)
// Date: 2026-12-05
//
// GET /api/cron/reminders: CLIENT reminders
// Called ONCE A DAY by Vercel Cron (vercel.json: "0 16 * * *" UTC, about
// 9 AM Calgary time; Vercel's free plan allows one run a day and may start it
// any time within that hour). Finds BOOKED appointments starting in the next
// 40 hours that haven't been reminded yet, emails each CLIENT once, then
// marks the appointment so nobody gets a second email.
//
// Groomers are NOT emailed here: they get ONE daily schedule email from
// app/api/cron/groomer-digest instead of one email per appointment.
//
// Note: the schema says every query must filter by ownerId. This route is a
// system job, so it deliberately looks across ALL accounts. It's still safe,
// because each appointment is only emailed to its own client.
//
// No `export const runtime` here: this project has cacheComponents on
// (next.config.ts), which forbids it. Routes already run on Node.js by
// default, which is what Nodemailer needs.
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { clientReminderEmail } from "@/lib/email-templates";
import { isCronAuthorized } from "@/lib/cron-auth";
import { unsubscribeUrls } from "@/lib/unsubscribe";
import { cancelUrl } from "@/lib/cancel";
import { settingsFromRow } from "@/lib/settings";

// How far ahead each daily run looks (see step 2).
const REMINDER_WINDOW_HOURS = 40;

export async function GET(request: Request) {
  // 1. SECURITY: only Vercel Cron (which sends CRON_SECRET) gets in.
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. The time window: from right now until 40 hours from now. Run once a
  //    day at ~9 AM, that covers the rest of today and ALL of tomorrow, so
  //    every appointment is reminded the day before (or the same morning if
  //    it was booked after the last run). A 24-hour window would remind a
  //    2 PM appointment only on its own morning.
  const now = new Date();
  const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_HOURS * 60 * 60 * 1000);

  // 3. FIND appointments that need a reminder.
  const appointments = await prisma.appointment.findMany({
    where: {
      status: "BOOKED",                     // skip cancelled / completed / no-show
      reminderSentAt: null,                 // skip ones already reminded
      startTime: { gte: now, lte: windowEnd }, // starts within the window
      // Skip groomers who turned client reminders off on their Settings page.
      // Their appointments aren't claimed, so if they turn reminders back on,
      // upcoming appointments still get one.
      owner: { clientRemindersEnabled: true },
      // Skip clients who opted out (link in an email, or staff on their page)
      dog: { client: { emailOptOut: false } },
    },
    // `include` pulls related rows in the same query (like an SQL JOIN)
    include: {
      owner: true,                              // the groomer (User), for their name
      dog: { include: { client: true } },       // the dog, and through it the client
      services: { include: { service: true } }, // join table → actual service names
    },
  });

  let sent = 0;
  let skippedNoEmail = 0;
  const failed: string[] = [];

  for (const appt of appointments) {
    const client = appt.dog.client;

    // 4. CLAIM the appointment before sending.
    //    updateMany only changes rows that still have reminderSentAt = null.
    //    If two runs overlap, only ONE gets count === 1. The other skips, so no
    //    double emails.
    const claimed = await prisma.appointment.updateMany({
      where: { id: appt.id, reminderSentAt: null },
      data: { reminderSentAt: new Date() },
    });
    if (claimed.count === 0) continue;

    // Client.email is optional. No email means nothing to send, but it stays
    // claimed (marked as handled) so we don't re-check it on every run.
    if (!client.email) {
      skippedNoEmail++;
      continue;
    }

    // This client's personal opt-out links. The origin (website address) comes
    // from this request, so links point to the deployed site in production
    // and to localhost when testing.
    const origin = new URL(request.url).origin;
    const optOut = unsubscribeUrls(origin, client.id);

    try {
      // 5. Email the client
      await sendEmail({
        to: client.email,
        oneClickUnsubscribeUrl: optOut.oneClick,
        ...clientReminderEmail({
          unsubscribeUrl: optOut.page,
          // "Cancel this appointment" link, signed for THIS appointment only
          cancelUrl: cancelUrl(origin, appt.id),
          clientName: `${client.firstName} ${client.lastName}`,
          dogName: appt.dog.name,
          groomerName: appt.owner.name,
          startTime: appt.startTime,
          services: appt.services.map((s) => s.service.name),
          // The groomer's Settings page values (null = not set → "")
          settings: settingsFromRow(appt.owner),
        }),
      });
      sent++;
    } catch (err) {
      // 6. Sending failed (Gmail down, bad password...). UN-claim it so the
      //    next run tries again instead of silently losing the reminder.
      console.error("Reminder failed for", appt.id, err);
      await prisma.appointment.update({
        where: { id: appt.id },
        data: { reminderSentAt: null },
      });
      failed.push(appt.id);
    }
  }

  // 7. A small summary so you (or the Vercel Cron log) can see what happened.
  return Response.json({ checked: appointments.length, sent, skippedNoEmail, failed });
}
