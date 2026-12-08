/*
 * File: app/api/services/[id]/route.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: REST endpoint for one service on the salon's price list. Every
 * method is for the salon owner (ADMIN) only; employees get 403, so they can
 * book services but never change prices. PUT replaces the whole service
 * ({ name, basePrice, durationMin, active }), PATCH changes some fields (e.g.
 * { active: false } to hide it from the booking form), and DELETE removes it.
 * New prices only apply to new bookings: past appointments keep the price they
 * were charged (AppointmentService.price). Responses: 200 with the service,
 * 204 after a delete, 400 invalid input, 401 signed out, 403 not the owner,
 * 404 not this salon's service, 409 duplicate name or a service that past
 * appointments still use (hide it instead).
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { serviceInputSchema, servicePatchSchema } from "@/lib/validation";
import { toServiceJson } from "@/lib/admin";
import { isUuid, jsonError, parseBody, prismaErrorCode, requireAdmin, serverError } from "@/lib/api-helpers";

type RouteContext = { params: Promise<{ id: string }> };

const NOT_FOUND = "Service not found.";

/** Saves validated fields; maps Prisma errors to 404 and 409. */
async function saveService(id: string, ownerId: string, data: Record<string, unknown>) {
  try {
    const row = await prisma.service.update({ where: { id, ownerId }, data });
    return NextResponse.json({ service: toServiceJson(row) });
  } catch (error) {
    const code = prismaErrorCode(error);
    if (code === "P2025") return jsonError(404, NOT_FOUND);
    if (code === "P2002") {
      return jsonError(409, "You already have a service with that name.", { name: ["Choose a different name."] });
    }
    return serverError("Saving service", error);
  }
}

// ---------------------------------------------------------------------------
// PUT /api/services/[id] (full update) and PATCH (partial update)
// ---------------------------------------------------------------------------

export async function PUT(request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const parsed = await parseBody(request, serviceInputSchema);
  if ("response" in parsed) return parsed.response;

  return saveService(id, auth.ownerId, parsed.data);
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const parsed = await parseBody(request, servicePatchSchema);
  if ("response" in parsed) return parsed.response;

  return saveService(id, auth.ownerId, parsed.data);
}

// ---------------------------------------------------------------------------
// DELETE /api/services/[id]
// ---------------------------------------------------------------------------

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  try {
    await prisma.service.delete({ where: { id, ownerId: auth.ownerId } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const code = prismaErrorCode(error);
    if (code === "P2025") return jsonError(404, NOT_FOUND);
    // P2003 = appointments still point at this service (foreign key)
    if (code === "P2003") {
      return jsonError(409, "Appointments already use this service, so it can't be deleted. Turn it off instead to hide it from new bookings.");
    }
    return serverError("DELETE /api/services/[id]", error);
  }
}
