/*
 * File: lib/booking.ts
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: Shared types and constants for the /appointments week calendar
 * (Appointment scheduling service). The types are the JSON shapes that
 * /api/appointments and /api/services send to the browser. Safe to import on
 * both the server and the browser (no database imports).
 */

export const APPOINTMENT_STATUSES = ["BOOKED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  BOOKED: "Booked",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No-show",
};

/**
 * The status as staff should read it. Same as APPOINTMENT_STATUS_LABELS,
 * except a cancellation made by the client (the link in their reminder
 * email) says "Cancelled by client", so staff know it wasn't the salon.
 */
export function appointmentStatusLabel(appointment: { status: AppointmentStatus; cancelledByClient: boolean }): string {
  if (appointment.status === "CANCELLED" && appointment.cancelledByClient) return "Cancelled by client";
  return APPOINTMENT_STATUS_LABELS[appointment.status];
}

/** An appointment as the calendar shows it: times are ISO timestamps (UTC). */
export type CalendarAppointment = {
  id: string;
  dogId: string;
  dogName: string;
  breed: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  cancelledByClient: boolean; // true = the client cancelled with the email link
  totalPrice: number;
  services: { id: string; name: string; price: number }[];
  notes: VisitNote[];
};

/** A note written about a visit */
export type VisitNote = {
  id: string;
  body: string;
  createdAt: string; // ISO timestamp (UTC)
  authorName: string;
};

/** Longest note the API accepts. */
export const MAX_NOTE_LENGTH = 2000;

/** A service from the account's price list (for the appointment details form). */
export type ServiceOption = {
  id: string;
  name: string;
  basePrice: number;
  durationMin: number;
};

/** Calendar snapping: appointments start and end on quarter hours. */
export const SLOT_MINUTES = 15;

/** Length of a new appointment dropped onto the calendar. */
export const DEFAULT_APPOINTMENT_MINUTES = 60;

/** Longest appointment the API accepts. */
export const MAX_APPOINTMENT_MINUTES = 12 * 60;

/** Widest date range one GET /api/appointments may ask for. */
export const MAX_RANGE_DAYS = 62;
