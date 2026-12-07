/*
 * File: lib/validation.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Zod schemas that check every client and dog request body
 * before it reaches the database (Architecture Design, section 5). Inputs are
 * the untrusted JSON bodies sent to the /api/clients and /api/dogs routes.
 * Each schema trims text, enforces required fields and lengths, and checks
 * phone, email and date formats; the "patch" schemas accept any subset of the
 * fields for PATCH requests. Outputs are typed, cleaned values, or a Zod
 * error that the API turns into a 400 response with a message per field.
 */
import { z } from "zod";
import { PREFERRED_CONTACT_OPTIONS, isValidCountryCode, isValidPhone } from "@/lib/clients";
import { APPOINTMENT_STATUSES, MAX_APPOINTMENT_MINUTES, MAX_NOTE_LENGTH, SLOT_MINUTES } from "@/lib/booking";

// ---------------------------------------------------------------------------
// Reusable field rules
// ---------------------------------------------------------------------------

/** Optional free text: may be empty, trimmed, limited in length. */
const optionalText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);

/** Required text: at least one character after trimming. */
const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required.`).max(max, `Keep this under ${max} characters.`);

/** The country code box in front of a phone number: 1 to 3 digits, e.g. "1". */
const countryCode = z.string().trim().refine(isValidCountryCode, "Enter a 1-3 digit country code.");

/** A yyyy-mm-dd date, or "" for no date. */
const optionalDate = z.union([z.literal(""), z.iso.date("Use the format YYYY-MM-DD.")]);

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

/** All editable client fields (used by POST and PUT, which send the full record). */
const clientFields = z.object({
  firstName: requiredText("First name", 100),
  lastName: requiredText("Last name", 100),
  phone: z.string().trim().refine(isValidPhone, "Enter a 10-digit phone number."),
  phoneCountryCode: countryCode,
  email: z
    .string()
    .trim()
    .max(254)
    .refine((value) => value === "" || z.email().safeParse(value).success, "Enter a valid email address."),
  address: optionalText(300),
  preferredContact: z.enum(PREFERRED_CONTACT_OPTIONS),
  notes: optionalText(2000),
});

/** Full client body, plus the rule that email is needed when it's the preferred contact. */
export const clientInputSchema = clientFields.refine(
  (client) => client.preferredContact !== "EMAIL" || client.email !== "",
  { message: "Email is required when email is the preferred contact.", path: ["email"] },
);

/** PATCH body: any subset of the client fields, nothing else allowed. */
export const clientPatchSchema = clientFields.partial().strict();

// ---------------------------------------------------------------------------
// Dog
// ---------------------------------------------------------------------------

/** All editable dog fields (used by PUT, which sends the full record). */
export const dogInputSchema = z.object({
  name: requiredText("Name", 60),
  breed: requiredText("Breed", 80),
  birthDate: optionalDate.refine(
    (value) => value === "" || new Date(value) <= new Date(),
    "Birth date can't be in the future.",
  ),
  weightKg: z
    .number("Weight must be a number.")
    .positive("Weight must be more than 0.")
    .max(150, "Weight must be 150 kg or less.")
    .nullable(),
  coatType: optionalText(100),
  temperament: optionalText(500),
  allergies: optionalText(500),
  vaccinationExpiry: optionalDate,
  preferredCut: optionalText(300),
});

/** POST body: the full dog plus which client owns it. */
export const dogCreateSchema = dogInputSchema.extend({
  clientId: z.uuid("Choose a valid client."),
});

/** PATCH body: any subset of the dog fields (a dog can't be moved to another client). */
export const dogPatchSchema = dogInputSchema.partial().strict();

// ---------------------------------------------------------------------------
// Appointment (the /appointments calendar)
// ---------------------------------------------------------------------------

const timestamp = z.iso.datetime({ offset: true, error: "Use an ISO date and time." });

/** True when the end is after the start and the length is reasonable. */
function validTimeRange({ startTime, endTime }: { startTime: string; endTime: string }) {
  const minutes = (new Date(endTime).getTime() - new Date(startTime).getTime()) / 60_000;
  return minutes >= SLOT_MINUTES && minutes <= MAX_APPOINTMENT_MINUTES;
}
const timeRangeMessage = {
  message: `An appointment must last between ${SLOT_MINUTES} minutes and ${MAX_APPOINTMENT_MINUTES / 60} hours.`,
  path: ["endTime"],
};

const serviceIds = z.array(z.uuid("Choose a valid service.")).max(20);

/** POST body: a dog dropped onto the calendar. */
export const appointmentCreateSchema = z
  .object({
    dogId: z.uuid("Choose a valid dog."),
    startTime: timestamp,
    endTime: timestamp,
    serviceIds: serviceIds.default([]),
  })
  .refine(validTimeRange, timeRangeMessage);

/** PATCH body: moved, resized, or details changed. Times are checked after merging. */
export const appointmentPatchSchema = z
  .object({
    startTime: timestamp,
    endTime: timestamp,
    status: z.enum(APPOINTMENT_STATUSES),
    serviceIds,
  })
  .partial()
  .strict();

/** POST /api/appointments/[id]/notes body. */
export const visitNoteSchema = z.object({
  body: requiredText("Note", MAX_NOTE_LENGTH),
});

export const appointmentTimesSchema = z
  .object({ startTime: timestamp, endTime: timestamp })
  .refine(validTimeRange, timeRangeMessage);

// ---------------------------------------------------------------------------
// Settings (the /settings page, PUT /api/settings)
// ---------------------------------------------------------------------------

/** "" (not set) or a valid email address. */
const optionalEmail = z
  .string()
  .trim()
  .max(254)
  .refine((value) => value === "" || z.email().safeParse(value).success, "Enter a valid email address.");

/** All settings fields. Every one is optional: "" means "use the default". */
export const settingsInputSchema = z.object({
  scheduleEmailsEnabled: z.boolean(),
  clientRemindersEnabled: z.boolean(),
  notificationEmail: optionalEmail,
  businessPhone: z
    .string()
    .trim()
    .refine((value) => value === "" || isValidPhone(value), "Enter a 10-digit phone number."),
  businessPhoneCountryCode: countryCode,
  businessAddress: optionalText(300),
  // Canadian postal code: letter-digit-letter, optional space, digit-letter-digit.
  businessPostalCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine((value) => value === "" || /^[A-Z]\d[A-Z] ?\d[A-Z]\d$/.test(value), "Use the format A1A 1A1.")
    // Always store it with the space in the middle: "t2m0l4" -> "T2M 0L4".
    .transform((value) => value.replace(/^(\w{3}) ?(\w{3})$/, "$1 $2")),
  emailSubject: optionalText(150),
  emailMessage: optionalText(1000),
  emailSignOff: optionalText(300),
  emailHeading: optionalText(120),
  emailLabelWhen: optionalText(40),
  emailLabelServices: optionalText(40),
  emailLabelGroomer: optionalText(40),
})
  // Directions need the whole address: if there's a street address, ask for the postal code too.
  .refine((s) => s.businessAddress === "" || s.businessPostalCode !== "", {
    message: "Add the postal code so Get directions finds the right place.",
    path: ["businessPostalCode"],
  });
