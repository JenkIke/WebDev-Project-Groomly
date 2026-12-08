/*
 * File: lib/api-helpers.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05 (roles added 2026-12-07)
 * Description: Small helpers shared by every API route handler so they all
 * behave the same way. Inputs are the incoming request, a Zod schema, a route
 * id, or an error thrown by Prisma. The helpers check that the user is signed
 * in and still active, work out which salon's data they may use (ownerId),
 * block employees from owner-only routes, read and validate the JSON body,
 * reject ids that aren't UUIDs, and turn known Prisma errors into the standard
 * status codes from the architecture (400 invalid input, 401 not signed in,
 * 403 wrong role, 404 not found, 409 conflict). Outputs are either the checked
 * value or a ready-to-return JSON error response shaped as { error, fieldErrors? }.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

// ---------------------------------------------------------------------------
// Error responses
// ---------------------------------------------------------------------------

/** A JSON error response, e.g. jsonError(404, "Client not found."). */
export function jsonError(
  status: number,
  message: string,
  fieldErrors?: Record<string, string[] | undefined>,
): NextResponse {
  return NextResponse.json({ error: message, ...(fieldErrors ? { fieldErrors } : {}) }, { status });
}

// ---------------------------------------------------------------------------
// Authentication
// ---------------------------------------------------------------------------

/** Who is calling an API route. */
export type Account = {
  userId: string; // the signed-in person (e.g. the author of a visit note)
  ownerId: string; // the salon whose data they use: filter every query by this
  role: "ADMIN" | "STAFF";
};

/**
 * Returns the signed-in account, or a 401 response. Every query must then
 * filter by account.ownerId so salons only ever see their own data. Owners
 * (ADMIN) use their own id; employees (STAFF) use their owner's id.
 *
 * The role and salon are read from the database on every call (one quick
 * lookup by primary key), so turning an employee off on /admin/staff locks
 * them out straight away instead of when their 8-hour login ends.
 */
export async function requireAccount(): Promise<Account | { response: NextResponse }> {
  const userId = await getUserId();
  if (!userId) return { response: jsonError(401, "You need to sign in.") };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, active: true, salonOwnerId: true },
  });
  if (!user || !user.active) return { response: jsonError(401, "You need to sign in.") };

  return { userId, ownerId: user.salonOwnerId ?? userId, role: user.role };
}

/** Like requireAccount(), but employees (STAFF) get a 403 response. */
export async function requireAdmin(): Promise<Account | { response: NextResponse }> {
  const account = await requireAccount();
  if ("response" in account) return account;
  if (account.role !== "ADMIN") {
    return { response: jsonError(403, "Only the salon owner can do this.") };
  }
  return account;
}

// ---------------------------------------------------------------------------
// Request parsing
// ---------------------------------------------------------------------------

/** Reads the JSON body and validates it, or returns a 400 response with per-field messages. */
export async function parseBody<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
): Promise<{ data: z.infer<Schema> } | { response: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { response: jsonError(400, "The request body must be valid JSON.") };
  }
  return validate(body, schema);
}

/** Validates any value against a schema, or returns a 400 response. */
export function validate<Schema extends z.ZodType>(
  value: unknown,
  schema: Schema,
): { data: z.infer<Schema> } | { response: NextResponse } {
  const result = schema.safeParse(value);
  if (!result.success) {
    const { formErrors, fieldErrors } = z.flattenError(result.error);
    const message = formErrors[0] ?? "Some fields need fixing.";
    return { response: jsonError(400, message, fieldErrors as Record<string, string[]>) };
  }
  return { data: result.data };
}

/** True if the id is a UUID. Database ids are UUIDs, so anything else can't exist. */
export function isUuid(id: string): boolean {
  return z.uuid().safeParse(id).success;
}

// ---------------------------------------------------------------------------
// Prisma errors
// ---------------------------------------------------------------------------

/** The Prisma error code (e.g. "P2025" record not found), if there is one. */
export function prismaErrorCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code: unknown }).code)
    : undefined;
}

/** Logs an unexpected error and returns a generic 500 response. */
export function serverError(context: string, error: unknown): NextResponse {
  console.error(`${context}:`, error);
  return jsonError(500, "Something went wrong. Please try again.");
}
