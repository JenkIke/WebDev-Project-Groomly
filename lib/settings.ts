/*
 * File: lib/settings.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Shared types and defaults for the Settings page, used by the
 * browser (the settings form and its live preview) and the server (the
 * /api/settings route and the reminder emails). Each groomer can set where
 * their daily schedule is sent, the phone and address clients see, and the
 * wording of the client reminder email. Empty fields fall back to the
 * defaults below. This file has no database or browser-only imports, so it
 * is safe to import anywhere.
 */

/** The settings as the API sends and receives them. Empty fields are "". */
export type Settings = {
  scheduleEmailsEnabled: boolean;  // false = no daily schedule email for me
  clientRemindersEnabled: boolean; // false = my clients get no reminder emails
  notificationEmail: string; // "" = send to the login email
  businessPhone: string;     // digits only, e.g. "4035550123"
  businessPhoneCountryCode: string; // e.g. "1" for +1
  businessAddress: string;   // street and city, e.g. "1301 16 Ave NW, Calgary, AB"
  businessPostalCode: string; // e.g. "T2M 0L4"
  emailSubject: string;      // "" = DEFAULT_EMAIL.subject
  emailMessage: string;      // "" = DEFAULT_EMAIL.message
  emailSignOff: string;      // "" = DEFAULT_EMAIL.signOff
  emailHeading: string;      // "" = DEFAULT_EMAIL.heading
  emailLabelWhen: string;    // "" = DEFAULT_EMAIL.labelWhen
  emailLabelServices: string; // "" = DEFAULT_EMAIL.labelServices
  emailLabelGroomer: string; // "" = DEFAULT_EMAIL.labelGroomer
};

/** The wording fields of Settings (what the email template needs). */
export type EmailWordingSettings = Pick<
  Settings,
  | "emailSubject"
  | "emailMessage"
  | "emailSignOff"
  | "emailHeading"
  | "emailLabelWhen"
  | "emailLabelServices"
  | "emailLabelGroomer"
>;

/**
 * The built-in wording of the client reminder email. A groomer who hasn't
 * changed anything gets exactly this. The {words} in curly brackets are
 * placeholders, swapped for real names when the email is sent.
 */
export const DEFAULT_EMAIL = {
  subject: "Reminder: {dog}'s grooming appointment",
  message: "Hi {client}, this is a friendly reminder about {dog}'s upcoming grooming appointment.",
  signOff: "See you soon!\n{groomer}", // \n = new line
  heading: "See you soon, {dog}!",
  // Labels on the left of the appointment details box in the email.
  labelWhen: "When",
  labelServices: "Services",
  labelGroomer: "Groomer",
};

/** The placeholders a groomer can use, shown as hints on the Settings page. */
export const PLACEHOLDERS = [
  { token: "{client}", description: "Client's full name" },
  { token: "{dog}", description: "Dog's name" },
  { token: "{groomer}", description: "Your name" },
] as const;

export type PlaceholderValues = { client: string; dog: string; groomer: string };

/**
 * Swaps each placeholder for its value:
 *   "Hi {client}!" + { client: "Jordan Smith" } → "Hi Jordan Smith!"
 * The /g flag replaces every occurrence, not just the first one.
 * Unknown words in brackets (like "{cat}") are left as they are.
 */
export function fillPlaceholders(template: string, values: PlaceholderValues): string {
  return template
    .replace(/\{client\}/g, values.client)
    .replace(/\{dog\}/g, values.dog)
    .replace(/\{groomer\}/g, values.groomer);
}

/** The wording to actually use: the groomer's own text, or the default if empty. */
export function emailWording(settings: EmailWordingSettings) {
  return {
    subject: settings.emailSubject.trim() || DEFAULT_EMAIL.subject,
    message: settings.emailMessage.trim() || DEFAULT_EMAIL.message,
    signOff: settings.emailSignOff.trim() || DEFAULT_EMAIL.signOff,
    heading: settings.emailHeading.trim() || DEFAULT_EMAIL.heading,
    labelWhen: settings.emailLabelWhen.trim() || DEFAULT_EMAIL.labelWhen,
    labelServices: settings.emailLabelServices.trim() || DEFAULT_EMAIL.labelServices,
    labelGroomer: settings.emailLabelGroomer.trim() || DEFAULT_EMAIL.labelGroomer,
  };
}

/** The settings as the database stores them: an empty field is null, not "". */
export type SettingsRow = { [Field in keyof Settings]: Settings[Field] | null };

/**
 * Database row (the User) -> Settings. null becomes "" so every field is a
 * string the email template and form inputs can use. Pass the whole User
 * row; extra columns (name, email...) are simply ignored.
 */
export function settingsFromRow(row: SettingsRow): Settings {
  return {
    scheduleEmailsEnabled: row.scheduleEmailsEnabled ?? true,
    clientRemindersEnabled: row.clientRemindersEnabled ?? true,
    notificationEmail: row.notificationEmail ?? "",
    businessPhone: row.businessPhone ?? "",
    businessPhoneCountryCode: row.businessPhoneCountryCode ?? "1",
    businessAddress: row.businessAddress ?? "",
    businessPostalCode: row.businessPostalCode ?? "",
    emailSubject: row.emailSubject ?? "",
    emailMessage: row.emailMessage ?? "",
    emailSignOff: row.emailSignOff ?? "",
    emailHeading: row.emailHeading ?? "",
    emailLabelWhen: row.emailLabelWhen ?? "",
    emailLabelServices: row.emailLabelServices ?? "",
    emailLabelGroomer: row.emailLabelGroomer ?? "",
  };
}

// ---------------------------------------------------------------------------
// Sample appointment for previews and test emails
// ---------------------------------------------------------------------------

/**
 * Made-up appointment used by the Settings preview, the "Send a test email"
 * button and the developer test on the Reminders page. Nothing here is in
 * the database. Tomorrow at 2:00 PM, so the date always looks realistic.
 */
export function sampleAppointment() {
  const tomorrow2pm = new Date();
  tomorrow2pm.setDate(tomorrow2pm.getDate() + 1);
  tomorrow2pm.setHours(14, 0, 0, 0);
  return {
    clientName: "Jordan Smith",
    dogName: "Biscuit",
    startTime: tomorrow2pm,
    services: ["Full Groom", "Nail Trim"],
  };
}

/**
 * A made-up day for the salon's daily schedule email, used by the "Send test
 * email" button on Settings and the dev preview. Three appointments tomorrow,
 * listed OUT of order on purpose, to show the email sorts them earliest-first.
 */
export function sampleSchedule() {
  const tomorrowAt = (hour: number) => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  return [
    { startTime: tomorrowAt(14), dogName: "Biscuit", clientName: "Jordan Smith", services: ["Full Groom", "Nail Trim"] },
    { startTime: tomorrowAt(9), dogName: "Luna", clientName: "Priya Patel", services: ["Bath & Brush"] },
    { startTime: tomorrowAt(11), dogName: "Max", clientName: "Sam O'Brien", services: [] },
  ];
}

/** Put in front of the subject of every test email, so it's obvious in the inbox. */
export const TEST_SUBJECT_PREFIX = "[Test] ";

/**
 * The full address for Google Maps: street + postal code. The postal code
 * makes "Get directions" land on the exact spot instead of guessing.
 * ("1301 16 Ave NW, Calgary, AB", "T2M 0L4") -> "1301 16 Ave NW, Calgary, AB T2M 0L4"
 */
export function fullAddress(address: string, postalCode: string): string {
  return [address.trim(), postalCode.trim()].filter(Boolean).join(" ");
}
