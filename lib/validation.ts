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
import { PREFERRED_CONTACT_OPTIONS, isValidPhone } from "@/lib/clients";

// ---------------------------------------------------------------------------
// Reusable field rules
// ---------------------------------------------------------------------------

/** Optional free text: may be empty, trimmed, limited in length. */
const optionalText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);

/** Required text: at least one character after trimming. */
const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required.`).max(max, `Keep this under ${max} characters.`);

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
