/*
 * File: app/cancel/actions.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: Server action behind the "Yes, cancel this appointment"
 * button on the public /cancel page. Its input is the submitted form, which
 * carries the appointment id (a) and the link's signature (t) as hidden
 * fields. The person clicking isn't signed in, so instead of a login check it
 * verifies the signature (lib/cancel.ts) before changing anything. If the
 * link is genuine and the appointment is still upcoming and booked, it is
 * set to CANCELLED and the salon gets an email. Output is a redirect back to
 * the same page, which then shows "Appointment cancelled".
 */
"use server";

import { redirect } from "next/navigation";
import { cancelAppointment, cancelToken, verifiedAppointmentId } from "@/lib/cancel";

export async function cancelAppointmentAction(formData: FormData) {
  // The form can be edited in the browser, so never trust it: check the
  // signature here on the server, every time.
  const appointmentId = verifiedAppointmentId(formData.get("a"), formData.get("t"));
  if (!appointmentId) redirect("/cancel"); // the page shows "This link isn't valid"

  // Does nothing if it's no longer cancellable (e.g. a second click, or the
  // time has passed); the page then shows the right message for that.
  await cancelAppointment(appointmentId);

  // Reload the page: it reads the database again and shows the result
  const query = new URLSearchParams({ a: appointmentId, t: cancelToken(appointmentId) });
  redirect(`/cancel?${query}`);
}
