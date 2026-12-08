/*
 * File: app/api/dogs/[id]/route.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: REST endpoint for one dog, identified by the [id] in the URL.
 * GET returns the dog with its owner's name. PUT replaces every editable
 * field with the JSON body, PATCH changes only the fields it sends (the
 * result is re-validated as a whole), and DELETE removes the dog. A dog
 * can't be moved to a different client through these routes. Every query is
 * limited to the signed-in account. Responses: 400 invalid input, 401 signed
 * out, 404 not found, and 409 when the dog has appointments and so can't be
 * deleted.
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import type { DogInput } from "@/lib/clients";
import { dogInputSchema, dogPatchSchema } from "@/lib/validation";
import { dogInputFromJson, toDogData, toDogJson } from "@/lib/serializers";
import {
  isUuid,
  jsonError,
  parseBody,
  prismaErrorCode,
  requireAccount,
  serverError,
  validate,
} from "@/lib/api-helpers";

type RouteContext = { params: Promise<{ id: string }> };

const NOT_FOUND = "Dog not found.";

// ---------------------------------------------------------------------------
// GET /api/dogs/[id]
// ---------------------------------------------------------------------------

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  try {
    const row = await prisma.dog.findFirst({
      where: { id, ownerId: auth.ownerId },
      include: { client: { select: { id: true, firstName: true, lastName: true } } },
    });
    if (!row) return jsonError(404, NOT_FOUND);

    return NextResponse.json({ dog: { ...toDogJson(row), client: row.client } });
  } catch (error) {
    return serverError("GET /api/dogs/[id]", error);
  }
}

// ---------------------------------------------------------------------------
// PUT /api/dogs/[id] (full update) and PATCH (partial update)
// ---------------------------------------------------------------------------

/** Saves validated dog fields; returns 404 if the dog isn't this account's. */
async function saveDog(id: string, ownerId: string, input: DogInput) {
  try {
    const row = await prisma.dog.update({ where: { id, ownerId }, data: toDogData(input) });
    return NextResponse.json({ dog: toDogJson(row) });
  } catch (error) {
    if (prismaErrorCode(error) === "P2025") return jsonError(404, NOT_FOUND);
    return serverError("Saving dog", error);
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const parsed = await parseBody(request, dogInputSchema);
  if ("response" in parsed) return parsed.response;

  return saveDog(id, auth.ownerId, parsed.data);
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const patch = await parseBody(request, dogPatchSchema);
  if ("response" in patch) return patch.response;

  try {
    const existing = await prisma.dog.findFirst({ where: { id, ownerId: auth.ownerId } });
    if (!existing) return jsonError(404, NOT_FOUND);

    const merged = validate({ ...dogInputFromJson(toDogJson(existing)), ...patch.data }, dogInputSchema);
    if ("response" in merged) return merged.response;

    return saveDog(id, auth.ownerId, merged.data);
  } catch (error) {
    return serverError("PATCH /api/dogs/[id]", error);
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/dogs/[id]
// ---------------------------------------------------------------------------

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  try {
    await prisma.dog.delete({ where: { id, ownerId: auth.ownerId } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const code = prismaErrorCode(error);
    if (code === "P2025") return jsonError(404, NOT_FOUND);
    if (code === "P2003") return jsonError(409, "This dog has appointments. Delete those appointments first.");
    return serverError("DELETE /api/dogs/[id]", error);
  }
}
