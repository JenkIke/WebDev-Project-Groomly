/*
 * File: app/api/clients/[id]/route.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: REST endpoint for one client, identified by the [id] in the
 * URL. GET returns the client and all of their dogs. PUT replaces every
 * editable field with the JSON body, PATCH changes only the fields it sends
 * (the result is re-validated as a whole), and DELETE removes the client and
 * their dogs. Every query is limited to the signed-in account, so another
 * account's client id returns 404 exactly like a missing one. Responses use
 * the standard codes: 400 invalid input, 401 signed out, 404 not found, and
 * 409 when a dog still has appointments and so can't be deleted.
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { clientInputSchema, clientPatchSchema } from "@/lib/validation";
import { clientInputFromJson, toClientData, toClientJson, toDogJson } from "@/lib/serializers";
import {
  isUuid,
  jsonError,
  parseBody,
  prismaErrorCode,
  requireAccount,
  serverError,
  validate,
} from "@/lib/api-helpers";
import type { ClientInput } from "@/lib/clients";

type RouteContext = { params: Promise<{ id: string }> };

const NOT_FOUND = "Client not found.";

// ---------------------------------------------------------------------------
// GET /api/clients/[id]
// ---------------------------------------------------------------------------

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  try {
    const row = await prisma.client.findFirst({
      where: { id, ownerId: auth.ownerId },
      include: { dogs: { orderBy: { name: "asc" } } },
    });
    if (!row) return jsonError(404, NOT_FOUND);

    return NextResponse.json({ client: toClientJson(row), dogs: row.dogs.map(toDogJson) });
  } catch (error) {
    return serverError("GET /api/clients/[id]", error);
  }
}

// ---------------------------------------------------------------------------
// PUT /api/clients/[id] (full update) and PATCH (partial update)
// ---------------------------------------------------------------------------

/** Saves validated client fields; returns 404 if the client isn't this account's. */
async function saveClient(id: string, ownerId: string, input: ClientInput) {
  try {
    const row = await prisma.client.update({
      where: { id, ownerId },
      data: toClientData(input),
    });
    return NextResponse.json({ client: toClientJson(row) });
  } catch (error) {
    if (prismaErrorCode(error) === "P2025") return jsonError(404, NOT_FOUND);
    return serverError("Saving client", error);
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const parsed = await parseBody(request, clientInputSchema);
  if ("response" in parsed) return parsed.response;

  return saveClient(id, auth.ownerId, parsed.data);
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const patch = await parseBody(request, clientPatchSchema);
  if ("response" in patch) return patch.response;

  try {
    const existing = await prisma.client.findFirst({ where: { id, ownerId: auth.ownerId } });
    if (!existing) return jsonError(404, NOT_FOUND);

    // Merge the change into the stored record, then check the whole thing
    // (e.g. switching preferred contact to EMAIL still needs an email).
    const merged = validate({ ...clientInputFromJson(toClientJson(existing)), ...patch.data }, clientInputSchema);
    if ("response" in merged) return merged.response;

    return saveClient(id, auth.ownerId, merged.data);
  } catch (error) {
    return serverError("PATCH /api/clients/[id]", error);
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/clients/[id]
// ---------------------------------------------------------------------------

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  try {
    // The client's dogs are deleted with it (onDelete: Cascade in the schema).
    await prisma.client.delete({ where: { id, ownerId: auth.ownerId } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const code = prismaErrorCode(error);
    if (code === "P2025") return jsonError(404, NOT_FOUND);
    if (code === "P2003") {
      return jsonError(409, "This client's dogs have appointments. Delete those appointments first.");
    }
    return serverError("DELETE /api/clients/[id]", error);
  }
}
