/*
 * File: app/api/dev/test-reminders/route.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: DEVELOPER TOOL, for testing only. Used by the "Test reminder
 * emails" panel on the Reminders page. It sends a client reminder email to
 * the clients you pick, using a MADE-UP appointment (tomorrow at 2 PM, Full
 * Groom and Nail Trim), so you can test the real email without booking
 * anything or waiting for the cron job. Nothing is saved to the database.
 *
 * What's real and what's fake in the email:
 *   real: the client's name and email, their first dog's name (or "Biscuit"
 *         if they have no dog), your Settings page wording, phone and address,
 *         and a working opt-out link for that client
 *   fake: the date, time and services
 * The subject starts with "[Test]" so it's easy to spot.
 *
 * Rules, same as the real reminders:
 *   - only your own clients (ownerId check)
 *   - clients with no email, or who opted out, are skipped (not emailed)
 *   - at most 10 clients per click, one click every 30 seconds
 *
 * IMPORTANT: Blocked in production (404), like /api/dev/email-preview, so
 * real clients can't get test emails from the live site. Use clients whose
 * email is yours (or a teammate's who agreed), not real customers.
 *
 * Input: { "clientIds": ["uuid", ...] }. Output: { sent: [names], skipped:
 * [{ name, reason }], failed: [names] }.
 *
 * How to test: npm run dev, open /reminders, tick a client whose email you
 * own, click "Send test reminder", then check that inbox (and spam).
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { clientReminderEmail } from "@/lib/email-templates";
import { sampleAppointment, settingsFromRow, TEST_SUBJECT_PREFIX } from "@/lib/settings";
import { unsubscribeUrls } from "@/lib/unsubscribe";
import { cancelUrl } from "@/lib/cancel";
import { testEmailWaitSeconds } from "@/lib/test-email-limit";
import { jsonError, parseBody, requireAccount, serverError } from "@/lib/api-helpers";

const MAX_CLIENTS = 10;

const bodySchema = z
  .object({
    clientIds: z
      .array(z.uuid("Choose valid clients."))
      .min(1, "Choose at least one client.")
      .max(MAX_CLIENTS, `Choose at most ${MAX_CLIENTS} clients at a time.`),
  })
  .strict();

export async function POST(request: Request) {
  // Developer tool only: never on the live site
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }

  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, bodySchema);
  if ("response" in parsed) return parsed.response;

  try {
    // The groomer (for their name and Settings page values)
    const owner = await prisma.user.findUnique({ where: { id: auth.ownerId } });
    if (!owner) return jsonError(401, "You need to sign in.");

    // Only this account's clients. Their first dog gives the email a real dog name.
    const clients = await prisma.client.findMany({
      where: { id: { in: parsed.data.clientIds }, ownerId: auth.ownerId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        emailOptOut: true,
        dogs: { select: { name: true }, orderBy: { name: "asc" }, take: 1 },
      },
    });

    // Each client's NEXT upcoming booked appointment, if they have one. The
    // test then uses its real date, services and a WORKING cancel link, so
    // you can test cancelling. Clients with no booking get the made-up
    // appointment and no cancel link (there's nothing real to cancel).
    const upcoming = await prisma.appointment.findMany({
      where: {
        ownerId: auth.ownerId,
        status: "BOOKED",
        startTime: { gt: new Date() },
        dog: { clientId: { in: clients.map((c) => c.id) } },
      },
      orderBy: { startTime: "asc" },
      select: {
        id: true,
        startTime: true,
        dog: { select: { name: true, clientId: true } },
        services: { select: { service: { select: { name: true } } } },
      },
    });
    if (clients.length === 0) return jsonError(404, "None of those clients were found.");

    const wait = testEmailWaitSeconds(auth.userId);
    if (wait > 0) return jsonError(429, `Please wait ${wait} seconds before sending more test emails.`);

    const settings = settingsFromRow(owner);
    const origin = new URL(request.url).origin;
    const sent: string[] = [];
    const skipped: { name: string; reason: string }[] = [];
    const failed: string[] = [];

    // One at a time (not all at once), so Gmail isn't hit with a burst
    for (const client of clients) {
      const name = `${client.firstName} ${client.lastName}`;
      if (!client.email) {
        skipped.push({ name, reason: "No email on file" });
        continue;
      }
      if (client.emailOptOut) {
        skipped.push({ name, reason: "Opted out of reminder emails" });
        continue;
      }

      const optOut = unsubscribeUrls(origin, client.id);
      // The list is sorted by time, so find() gives this client's soonest one
      const real = upcoming.find((appt) => appt.dog.clientId === client.id);
      const email = clientReminderEmail({
        ...sampleAppointment(), // fake time and services...
        // ...replaced by the real booking when there is one
        ...(real && {
          startTime: real.startTime,
          services: real.services.map((s) => s.service.name),
        }),
        clientName: name, // real client
        dogName: real?.dog.name ?? client.dogs[0]?.name ?? sampleAppointment().dogName,
        groomerName: owner.name,
        settings,
        unsubscribeUrl: optOut.page,
        cancelUrl: real ? cancelUrl(origin, real.id) : undefined,
      });

      try {
        await sendEmail({
          to: client.email,
          oneClickUnsubscribeUrl: optOut.oneClick,
          ...email,
          subject: TEST_SUBJECT_PREFIX + email.subject,
        });
        sent.push(name);
      } catch (err) {
        console.error("Test reminder failed for", client.id, err);
        failed.push(name);
      }
    }

    return NextResponse.json({ sent, skipped, failed });
  } catch (error) {
    return serverError("POST /api/dev/test-reminders", error);
  }
}
