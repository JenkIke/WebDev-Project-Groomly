// File: app/api/cron/groomer-digest/route.ts
// Author: Harderick Dhillon (STAX OVERFLOWERS)
// Date: 2026-12-05
//
// GET /api/cron/groomer-digest: the groomer's DAILY SCHEDULE email
// Called ONCE A DAY by Vercel Cron (vercel.json: "0 6 * * *" UTC, about 11 PM
// Calgary time; Vercel's free plan may start it any time within that hour).
// Each groomer gets ONE email listing all their BOOKED appointments for the
// next day, instead of one email per appointment.
//
// Why a separate route from /api/cron/reminders? That one emails CLIENTS,
// one email per appointment, in the morning. This one emails the GROOMER one
// summary at night, so they're separate jobs with their own times.
//
// IMPORTANT: Schedule this ONCE a day only. It doesn't track "already sent", so
// calling it twice in a day sends the schedule twice.
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { groomerDigestEmail, type ScheduleItem } from "@/lib/email-templates";
import { isCronAuthorized } from "@/lib/cron-auth";

export async function GET(request: Request) {
  // 1. SECURITY: same CRON_SECRET check as the reminders route
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. The window: now → 24 hours from now. Run at about 11 PM, that covers
  //    late tonight until about 11 PM tomorrow, i.e. tomorrow's working day.
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  // Which day to name in the email ("Sunday, December 6").
  // We use the MIDDLE of the window (now + 12h), not `now`: at 11 PM, `now`
  // is still today, but noon of the window is safely tomorrow. It also still
  // works if Vercel starts the job late in the hour or after midnight.
  const scheduleDay = new Date(now.getTime() + 12 * 60 * 60 * 1000);

  // 3. Every BOOKED appointment in the window, across all groomers.
  //    (No reminderSentAt filter: that field belongs to the CLIENT reminder.)
  const appointments = await prisma.appointment.findMany({
    where: {
      status: "BOOKED",
      startTime: { gte: now, lte: in24h },
      // Skip groomers who turned the daily schedule off on their Settings page
      owner: { scheduleEmailsEnabled: true },
    },
    include: {
      owner: true,
      dog: { include: { client: true } },
      services: { include: { service: true } },
    },
    orderBy: { startTime: "asc" }, // earliest first
  });

  // 4. GROUP the appointments by groomer.
  //    A Map works like a dictionary: key = groomer's id, value = their info
  //    plus a list of their appointments.
  //    e.g. "id-of-alex" → { name: "Alex", email: "...", items: [appt1, appt2] }
  const byGroomer = new Map<string, { name: string; email: string; items: ScheduleItem[] }>();

  for (const appt of appointments) {
    // First appointment for this groomer? Create their empty group.
    if (!byGroomer.has(appt.ownerId)) {
      byGroomer.set(appt.ownerId, {
        name: appt.owner.name,
        // The email set on the Settings page, or the login email if none
        email: appt.owner.notificationEmail ?? appt.owner.email,
        items: [],
      });
    }
    // Add this appointment to the groomer's list
    byGroomer.get(appt.ownerId)!.items.push({
      startTime: appt.startTime,
      dogName: appt.dog.name,
      clientName: `${appt.dog.client.firstName} ${appt.dog.client.lastName}`,
      services: appt.services.map((s) => s.service.name),
    });
  }

  // 5. Send ONE email per groomer. Groomers with no appointments aren't in
  //    the Map, so they get nothing (no "you have 0 appointments" spam).
  let sent = 0;
  const failed: string[] = [];

  for (const groomer of byGroomer.values()) {
    try {
      await sendEmail({ to: groomer.email, ...groomerDigestEmail(groomer.name, groomer.items, scheduleDay) });
      sent++;
    } catch (err) {
      // One groomer failing shouldn't stop the others from getting theirs
      console.error("Digest failed for", groomer.email, err);
      failed.push(groomer.email);
    }
  }

  return Response.json({ appointments: appointments.length, groomers: byGroomer.size, sent, failed });
}
