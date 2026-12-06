/*
 * File: lib/clients.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Shared types and helper functions for clients and dogs, used
 * by both the browser (client pages) and the server (API routes). The Client
 * and Dog types are the JSON shapes that /api/clients and /api/dogs send and
 * receive, and they mirror the Groomly data model (Architecture Design,
 * Figure 2). Inputs are plain client and dog values; the helpers process them
 * to build display names, normalize and format phone numbers, calculate a
 * dog's age, check vaccination expiry and format dates in the salon's time
 * zone. Outputs are those derived values. This file has no database or
 * browser-only imports, so it is safe to import anywhere.
 */

// ---------------------------------------------------------------------------
// Types (match the Client and Dog entities in the data model)
// ---------------------------------------------------------------------------

export const PREFERRED_CONTACT_OPTIONS = ["PHONE", "EMAIL", "TEXT"] as const;
export type PreferredContact = (typeof PREFERRED_CONTACT_OPTIONS)[number];

export const PREFERRED_CONTACT_LABELS: Record<PreferredContact, string> = {
  PHONE: "Phone call",
  EMAIL: "Email",
  TEXT: "Text message",
};

/** A client as returned by the API. Optional text fields are "" when empty. */
export type Client = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string; // stored as digits only, e.g. "4035550142"
  phoneCountryCode: string; // digits only, e.g. "1" for +1 (Canada/US)
  email: string;
  address: string;
  preferredContact: PreferredContact;
  notes: string;
  createdAt: string; // ISO timestamp (UTC)
  emailOptOut: boolean;  // true = no reminder emails (client clicked opt out, or staff set it)
  emailOptOutAt: string; // ISO timestamp of the opt-out, or "" when opted in
};

/**
 * The editable fields of a client (what POST and PUT /api/clients accept).
 * The email opt-out isn't part of the edit form: it changes through its own
 * endpoint, PUT /api/clients/[id]/email-preference.
 */
export type ClientInput = Omit<Client, "id" | "createdAt" | "emailOptOut" | "emailOptOutAt">;

/** A client row in the list, with the names of their dogs. */
export type ClientSummary = Client & { dogs: { id: string; name: string }[] };

/** A dog as returned by the API. Optional text and dates are "" when empty. */
export type Dog = {
  id: string;
  clientId: string;
  name: string;
  breed: string;
  birthDate: string; // yyyy-mm-dd
  weightKg: number | null;
  coatType: string;
  temperament: string;
  allergies: string;
  vaccinationExpiry: string; // yyyy-mm-dd
  preferredCut: string;
  photoUrl: string;
};

/** The editable fields of a dog (what PUT /api/dogs/[id] accepts). */
export type DogInput = Omit<Dog, "id" | "clientId" | "photoUrl">;

/** A dog with its owner's name, used by dog search (e.g. when booking). */
export type DogWithOwner = Dog & {
  client: { id: string; firstName: string; lastName: string };
};

/** Number of clients per page (matches GET /api/clients, 25 per page). */
export const CLIENTS_PAGE_SIZE = 25;

/** Vaccinations expiring within this many days are flagged on the page. */
export const VACCINATION_WARNING_DAYS = 30;

/** Times are stored in UTC and shown in the salon's time zone (Architecture Design, section 3). */
export const SALON_TIME_ZONE = "America/Edmonton";

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** "Thompson, Sarah" style name used for sorting and lists. */
export function clientSortName(client: Pick<Client, "firstName" | "lastName">): string {
  return `${client.lastName}, ${client.firstName}`;
}

/** "Sarah Thompson" style name used for headings. */
export function clientFullName(client: Pick<Client, "firstName" | "lastName">): string {
  return `${client.firstName} ${client.lastName}`;
}

// ---------------------------------------------------------------------------
// Phone numbers
// ---------------------------------------------------------------------------

/** Strips everything except digits so "403-555-0142" becomes "4035550142". */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * True for a North American phone number: 10 digits, or 11 digits starting
 * with the country code 1. Punctuation and spaces are ignored.
 */
export function isValidPhone(phone: string): boolean {
  const digits = digitsOnly(phone);
  return digits.length === 10 || (digits.length === 11 && digits.startsWith("1"));
}

/**
 * Converts a phone number to the 10-digit form saved in the database, so
 * searching "4035550142" or "555-0142" finds it however it was typed.
 */
export function normalizePhone(phone: string): string {
  const digits = digitsOnly(phone);
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}

/** Formats a phone number for display: "4035550142" becomes "403-555-0142". */
export function formatPhone(phone: string): string {
  const digits = normalizePhone(phone);
  if (digits.length !== 10) return phone; // leave unusual numbers as entered
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/** Phone numbers are typed as 10 digits; the country code goes in its own box. */
export const PHONE_DIGITS = 10;
export const DEFAULT_COUNTRY_CODE = "1";

/**
 * Formats a phone number WHILE it's being typed: keeps only digits, stops at
 * 10, and adds the dashes as you go. "4035" -> "403-5", "4035550142" ->
 * "403-555-0142". Used by the PhoneInput box on every form.
 */
export function formatPhoneInput(value: string): string {
  const digits = digitsOnly(value).slice(0, PHONE_DIGITS);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/** A country calling code is 1 to 3 digits: "1" (Canada/US), "44" (UK), "852"... */
export function isValidCountryCode(code: string): boolean {
  return /^\d{1,3}$/.test(code);
}

/** Phone with its country code for display: ("1", "4035550142") -> "+1 403-555-0142". */
export function formatPhoneWithCode(countryCode: string, phone: string): string {
  return `+${countryCode || DEFAULT_COUNTRY_CODE} ${formatPhone(phone)}`;
}

/**
 * A "tel:" link opens the phone's dialer with the number filled in. It needs
 * the full international number with no spaces or dashes: "tel:+14035550142".
 */
export function telHref(countryCode: string, phone: string): string {
  return `tel:+${countryCode || DEFAULT_COUNTRY_CODE}${normalizePhone(phone)}`;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

/** Parses a yyyy-mm-dd string as a local date (avoids the UTC off-by-one-day bug). */
function parseLocalDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Formats a yyyy-mm-dd string for display, e.g. "Mar 1, 2027". */
export function formatDate(isoDate: string): string {
  if (!isoDate) return "—";
  return parseLocalDate(isoDate).toLocaleDateString("en-CA", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Formats a UTC timestamp as a date in the salon's time zone, so a client
 * added at 8 PM in Calgary shows that day, not the next UTC day.
 */
export function formatTimestampDate(isoTimestamp: string): string {
  if (!isoTimestamp) return "—";
  return new Date(isoTimestamp).toLocaleDateString("en-CA", {
    timeZone: SALON_TIME_ZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Age in whole years, or months for dogs under a year old. */
export function dogAge(birthDate: string, today: Date = new Date()): string {
  if (!birthDate) return "Unknown age";
  const born = parseLocalDate(birthDate);
  let months = (today.getFullYear() - born.getFullYear()) * 12 + (today.getMonth() - born.getMonth());
  if (today.getDate() < born.getDate()) months -= 1;
  if (months < 12) return `${Math.max(months, 0)} mo`;
  const years = Math.floor(months / 12);
  return `${years} yr${years === 1 ? "" : "s"}`;
}

export type VaccinationStatus = "expired" | "expiring" | "ok" | "unknown";

/** Classifies a vaccination expiry date relative to today. */
export function vaccinationStatus(expiry: string, today: Date = new Date()): VaccinationStatus {
  if (!expiry) return "unknown";
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysLeft = (parseLocalDate(expiry).getTime() - startOfToday.getTime()) / 86_400_000;
  if (daysLeft < 0) return "expired";
  if (daysLeft <= VACCINATION_WARNING_DAYS) return "expiring";
  return "ok";
}
