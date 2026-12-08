/*
 * File: lib/cancel.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: The "Cancel this appointment" link in client reminder emails.
 * The client isn't signed in, so the link proves itself: it carries the
 * appointment id plus a signature made with AUTH_SECRET (lib/signed-link.ts),
 * and changing the id breaks it. Inputs are an appointment id (and a token
 * to check). Outputs are the link, the checked id, the appointment details
 * the /cancel page shows, and cancelAppointment(), which sets the status to
 * CANCELLED and emails the salon so they know the time is free.
 *
 * Rules: only an upcoming BOOKED appointment can be cancelled online. A past,
 * completed, no-show or already-cancelled appointment can't (the page says to
 * call the salon instead).
 * Server-only: it uses AUTH_SECRET, the database and Gmail.
 */
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { appointmentCancelledEmail } from "@/lib/email-templates";
import { signId, verifiedId } from "@/lib/signed-link";

/** The signature for one appointment's cancel link. */
export function cancelToken(appointmentId: string): string {
  return signId("cancel", appointmentId);
}

/**
 * The link that goes in the email, e.g.
 * https://groomly.vercel.app/cancel?a=<appointment id>&t=<token>
 * `origin` comes from the request, so it's localhost while testing and the
 * real site once deployed.
 */
export function cancelUrl(origin: string, appointmentId: string): string {
  const query = new URLSearchParams({ a: appointmentId, t: cancelToken(appointmentId) });
  return `${origin}/cancel?${query}`;
}

/** Reads ?a=<appointment id>&t=<token> and returns the id if the link is genuine, else null. */
export function verifiedAppointmentId(a: unknown, t: unknown): string | null {
  return verifiedId("cancel", a, t);
}

/** True if this appointment can still be cancelled online: booked, and not started yet. */
export function canCancelOnline(appointment: { status: string; startTime: Date }): boolean {
  return appointment.status === "BOOKED" && appointment.startTime > new Date();
}

/**
 * What the /cancel page shows. Only the fields it needs: nothing private
 * like notes, the client's address or prices.
 */
export function findAppointmentForCancel(appointmentId: string) {
  return prisma.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      status: true,
      cancelledByClient: true,
      startTime: true,
      dog: { select: { name: true, client: { select: { firstName: true } } } },
      owner: { select: { name: true, businessPhone: true, businessPhoneCountryCode: true } },
      services: { select: { service: { select: { name: true } } } },
    },
  });
}

/**
 * Cancels the appointment. Returns true if it was cancelled now, false if it
 * couldn't be (already cancelled, finished, or the time has passed).
 *
 * updateMany with the rules in the `where` does the check and the change in
 * ONE step, so two clicks at once can't both "win", and a link can't cancel
 * an appointment after it has started.
 */
export async function cancelAppointment(appointmentId: string): Promise<boolean> {
  const result = await prisma.appointment.updateMany({
    where: { id: appointmentId, status: "BOOKED", startTime: { gt: new Date() } },
    // cancelledByClient: staff see "Cancelled by client" instead of "Cancelled"
    data: { status: "CANCELLED", cancelledByClient: true },
  });
  if (result.count === 0) return false;

  await notifySalon(appointmentId);
  return true;
}

/**
 * Emails the salon owner that a client cancelled, so they can fill the slot.
 * It goes to their "Send my schedule to" email, or their login email. A
 * Gmail problem is logged but doesn't undo the cancel: the appointment
 * already shows as Cancelled in the app either way.
 */
async function notifySalon(appointmentId: string) {
  try {
    const appt = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        startTime: true,
        dog: { select: { name: true, client: { select: { firstName: true, lastName: true } } } },
        owner: { select: { name: true, email: true, notificationEmail: true } },
      },
    });
    if (!appt) return;

    await sendEmail({
      to: appt.owner.notificationEmail ?? appt.owner.email,
      ...appointmentCancelledEmail({
        groomerName: appt.owner.name,
        clientName: `${appt.dog.client.firstName} ${appt.dog.client.lastName}`,
        dogName: appt.dog.name,
        startTime: appt.startTime,
      }),
    });
  } catch (err) {
    console.error("Cancel notice email failed for", appointmentId, err);
  }
}
