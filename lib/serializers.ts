/*
 * File: lib/serializers.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Converts between database rows and the JSON shapes the API
 * sends to the browser. Inputs are Prisma Client and Dog rows (with nullable
 * columns, Decimal weights and Date objects) or validated input from the
 * browser (with "" for empty fields). Processing maps null to "" and back,
 * turns dates into yyyy-mm-dd strings, turns Decimal weights into numbers and
 * normalizes phone numbers to digits. Outputs are the Client and Dog types in
 * lib/clients.ts, or the data objects Prisma expects for create and update.
 */
import type { Client as ClientRow, Dog as DogRow, Prisma } from "@/lib/generated/prisma/client";
import type { CalendarAppointment, VisitNote } from "@/lib/booking";
import { formatPhoneWithCode, normalizePhone, type Client, type ClientInput, type Dog, type DogInput } from "@/lib/clients";

// ---------------------------------------------------------------------------
// Database row -> API JSON
// ---------------------------------------------------------------------------

/** A @db.Date column as "yyyy-mm-dd", or "" when empty. */
function toDateString(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : "";
}

export function toClientJson(row: ClientRow): Client {
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    phone: row.phone,
    phoneCountryCode: row.phoneCountryCode,
    email: row.email ?? "",
    address: row.address ?? "",
    preferredContact: row.preferredContact,
    notes: row.notes ?? "",
    createdAt: row.createdAt.toISOString(),
    emailOptOut: row.emailOptOut,
    emailOptOutAt: row.emailOptOutAt ? row.emailOptOutAt.toISOString() : "",
  };
}

export function toDogJson(row: DogRow): Dog {
  return {
    id: row.id,
    clientId: row.clientId,
    name: row.name,
    breed: row.breed,
    birthDate: toDateString(row.birthDate),
    weightKg: row.weightKg === null ? null : row.weightKg.toNumber(),
    coatType: row.coatType ?? "",
    temperament: row.temperament ?? "",
    allergies: row.allergies ?? "",
    vaccinationExpiry: toDateString(row.vaccinationExpiry),
    preferredCut: row.preferredCut ?? "",
    photoUrl: row.photoUrl ?? "",
  };
}

/** What to load with an appointment so the calendar can draw it. */
export const appointmentInclude = {
  dog: { select: { name: true, breed: true, client: { select: { id: true, firstName: true, lastName: true, phone: true, phoneCountryCode: true } } } },
  services: { include: { service: { select: { name: true } } } },
  notes: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } },
} satisfies Prisma.AppointmentInclude;

type AppointmentRow = Prisma.AppointmentGetPayload<{ include: typeof appointmentInclude }>;

export function toAppointmentJson(row: AppointmentRow): CalendarAppointment {
  return {
    id: row.id,
    dogId: row.dogId,
    dogName: row.dog.name,
    breed: row.dog.breed,
    clientId: row.dog.client.id,
    clientName: `${row.dog.client.firstName} ${row.dog.client.lastName}`,
    clientPhone: formatPhoneWithCode(row.dog.client.phoneCountryCode, row.dog.client.phone),
    startTime: row.startTime.toISOString(),
    endTime: row.endTime.toISOString(),
    status: row.status,
    cancelledByClient: row.cancelledByClient,
    totalPrice: row.totalPrice.toNumber(),
    services: row.services
      .map((s) => ({ id: s.serviceId, name: s.service.name, price: s.price.toNumber() }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    notes: row.notes.map(toVisitNoteJson),
  };
}

type VisitNoteRow = { id: string; body: string; createdAt: Date; author: { name: string } };

export function toVisitNoteJson(row: VisitNoteRow): VisitNote {
  return { id: row.id, body: row.body, createdAt: row.createdAt.toISOString(), authorName: row.author.name };
}

// ---------------------------------------------------------------------------
// Validated input -> database data
// ---------------------------------------------------------------------------

/** Empty strings are stored as NULL so "no value" means the same thing everywhere. */
function emptyToNull(value: string): string | null {
  return value === "" ? null : value;
}

/** "yyyy-mm-dd" to a Date at midnight UTC (what a @db.Date column stores), or null. */
function toDateOrNull(value: string): Date | null {
  return value === "" ? null : new Date(`${value}T00:00:00.000Z`);
}

export function toClientData(input: ClientInput) {
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    phone: normalizePhone(input.phone),
    phoneCountryCode: input.phoneCountryCode,
    email: emptyToNull(input.email.toLowerCase()),
    address: emptyToNull(input.address),
    preferredContact: input.preferredContact,
    notes: emptyToNull(input.notes),
  };
}

export function toDogData(input: DogInput) {
  return {
    name: input.name,
    breed: input.breed,
    birthDate: toDateOrNull(input.birthDate),
    weightKg: input.weightKg,
    coatType: emptyToNull(input.coatType),
    temperament: emptyToNull(input.temperament),
    allergies: emptyToNull(input.allergies),
    vaccinationExpiry: toDateOrNull(input.vaccinationExpiry),
    preferredCut: emptyToNull(input.preferredCut),
  };
}

/** The editable fields of a stored client, used to merge a PATCH before re-validating. */
export function clientInputFromJson(client: Client): ClientInput {
  const { firstName, lastName, phone, phoneCountryCode, email, address, preferredContact, notes } = client;
  return { firstName, lastName, phone, phoneCountryCode, email, address, preferredContact, notes };
}

/** The editable fields of a stored dog, used to merge a PATCH before re-validating. */
export function dogInputFromJson(dog: Dog): DogInput {
  const { name, breed, birthDate, weightKg, coatType, temperament, allergies, vaccinationExpiry, preferredCut } = dog;
  return { name, breed, birthDate, weightKg, coatType, temperament, allergies, vaccinationExpiry, preferredCut };
}
