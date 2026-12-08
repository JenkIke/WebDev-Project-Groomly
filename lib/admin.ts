/*
 * File: lib/admin.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: Shared types and converters for the two owner-only (ADMIN)
 * areas: the service price list (/admin/services) and the staff accounts
 * (/admin/staff). Inputs are Prisma Service and User rows read by the API
 * routes. Processing turns the Decimal price into a plain number and keeps
 * only the user columns that are safe to send, so the password hash never
 * leaves the server. Outputs are the ServiceRecord and StaffMember JSON shapes
 * that the API returns and the browser components display. Safe to import on
 * both the server and the browser.
 */
import type { ServiceOption } from "@/lib/booking";

// ---------------------------------------------------------------------------
// Services (price list)
// ---------------------------------------------------------------------------

/** A service as the owner manages it, including hidden (inactive) ones. */
export type ServiceRecord = ServiceOption & { active: boolean };

/** What the service form edits. Number fields stay text while typing. */
export type ServiceFormValues = { name: string; basePrice: string; durationMin: string; active: boolean };

/** The parts of a Service row this file needs (basePrice is a Prisma Decimal). */
type ServiceRow = { id: string; name: string; basePrice: { toNumber(): number }; durationMin: number; active: boolean };

export function toServiceJson(row: ServiceRow): ServiceRecord {
  return {
    id: row.id,
    name: row.name,
    basePrice: row.basePrice.toNumber(),
    durationMin: row.durationMin,
    active: row.active,
  };
}

// ---------------------------------------------------------------------------
// Staff accounts
// ---------------------------------------------------------------------------

export type StaffMember = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "STAFF";
  active: boolean;
  createdAt: string; // ISO timestamp
};

/** The only User columns the staff API reads. Never add passwordHash here. */
export const staffSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  createdAt: true,
} as const;

type StaffRow = { id: string; name: string; email: string; role: "ADMIN" | "STAFF"; active: boolean; createdAt: Date };

export function toStaffJson(row: StaffRow): StaffMember {
  return { ...row, createdAt: row.createdAt.toISOString() };
}
