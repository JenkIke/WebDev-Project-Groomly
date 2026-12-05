/*
 * File: lib/api-helpers.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Small helpers shared by every API route handler so they all
 * behave the same way. Inputs are the incoming request, a Zod schema, a route
 * id, or an error thrown by Prisma. The helpers check that the user is signed
 * in, read and validate the JSON body, reject ids that aren't UUIDs, and turn
 * known Prisma errors into the standard status codes from the architecture
 * (400 invalid input, 401 not signed in, 404 not found, 409 conflict).
 * Outputs are either the checked value or a ready-to-return JSON error
 * response shaped as { error, fieldErrors? }.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserId } from "@/lib/auth/session";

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

/**
 * Returns the signed-in user's id, or a 401 response. Every query must then
 * filter by this id (ownerId) so accounts only ever see their own data.
 */
export async function requireUserId(): Promise<{ userId: string } | { response: NextResponse }> {
  const userId = await getUserId();
  if (!userId) return { response: jsonError(401, "You need to sign in.") };
  return { userId };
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
