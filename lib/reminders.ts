/*
 * File: lib/reminders.ts
 * Author: Jedidiah Belayneh (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Shared types and helpers for the reminder status dashboard (/reminders and
 * /api/reminders). Inputs are an appointment's start time, the client's
 * email and when its reminder was sent. getReminderStatus() decides the
 * status: "No email", "Recorded" (already sent), "Overdue", "Pending"
 * (within 24 hours) or "Scheduled". formatReminderDate() and isSameDay()
 * format and compare dates in Calgary time (America/Edmonton). Outputs are
 * the status labels and formatted dates the dashboard shows.
 */
export type ReminderStatus =
    | "Recorded"
    | "Scheduled"
    | "Pending"
    | "Overdue"
    | "No email";

export interface ReminderRecord {
    id: string;
    clientId: string;
    clientName: string;
    dogName: string;
    email: string | null;
    services: string[];
    startTime: string;
    reminderSentAt: string | null;
    status: ReminderStatus;
}

export interface ReminderResponse {
    reminders: ReminderRecord[];
    checkedAt: string;
}

// Determine the status of an appointment reminder.
export function getReminderStatus(
    email: string | null,
    reminderSentAt: Date | null,
    startTime: Date,
    now: Date
): ReminderStatus {
    if (!email?.trim()) return "No email";

    if (reminderSentAt) return "Recorded";

    if (startTime <= now) return "Overdue";

    const in24Hours = new Date(
        now.getTime() + 24 * 60 * 60 * 1000
    );

    if (startTime <= in24Hours) return "Pending";

    return "Scheduled";
}

// Display appointment dates in Calgary time.
export function formatReminderDate(value: string): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Edmonton",
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(value));
}

// Determine whether two dates fall on the same day in Calgary.
export function isSameDay(
    first: Date,
    second: Date
): boolean {
    const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Edmonton",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    });

    return formatter.format(first) === formatter.format(second);
}