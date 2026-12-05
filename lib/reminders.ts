export type ReminderStatus = "Recorded" | "Scheduled" | "Pending" | "Overdue" | "No email";

export type ReminderRecord = {
    id: string;
    clientId: string;
    clientName: string;
    dogName: string;
    email: string | null;
    services: string[];
    startTime: string;
    reminderSentAt: string | null;
    status: ReminderStatus;
};

export type ReminderResponse = { reminders: ReminderRecord[]; checkedAt: string };

export function getReminderStatus(
    email: string | null,
    reminderSentAt: Date | null,
    startTime: Date,
    now: Date
): ReminderStatus {
    // A client without an email cannot receive reminders.
    if (!email?.trim()) return "No email";

    // The automatic reminder job has marked this appointment.
    if (reminderSentAt) return "Recorded";

    // The appointment has already started.
    if (startTime <= now) return "Overdue";

    // Reminders become eligible within 24 hours.
    const in24Hours = new Date(
        now.getTime() + 24 * 60 * 60 * 1000
    );

    if (startTime <= in24Hours) return "Pending";

    // The appointment is more than 24 hours away.
    return "Scheduled";
}

export function formatReminderDate(value: string) {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Edmonton",
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(value));
}
