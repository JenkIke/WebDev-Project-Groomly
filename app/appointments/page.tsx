/*
 * File: app/appointments/page.tsx
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: Route for /appointments: a week calendar with a clients
 * sidebar. Drag a client's dog onto the calendar to book it, drag an
 * appointment to move it, or stretch its bottom edge to change its length.
 * The interactive parts live in AppointmentsBoard (a client component).
 */
import type { Metadata } from "next";
import { AppointmentsBoard } from "@/components/appointments/AppointmentsBoard";

export const metadata: Metadata = {
  title: "Appointments · Groomly",
};

export default function AppointmentsPage() {
  return (
    <div className="flex h-svh min-h-140 flex-col">
      <AppointmentsBoard />
    </div>
  );
}
