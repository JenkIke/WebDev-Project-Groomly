/*
 * File: app/api/appointments/[id]/route.ts
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: REST endpoint for one appointment. PATCH changes any of
 * startTime, endTime, status and serviceIds (dragging or stretching it on the
 * calendar, or the details form); the merged times are re-checked, and new
 * services replace the old ones and re-price the appointment. DELETE removes
 * it. Every query is limited to the signed-in account. Responses: 400 invalid
 * input, 401 signed out, 404 not found.
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { appointmentPatchSchema, appointmentTimesSchema } from "@/lib/validation";
import { appointmentInclude, toAppointmentJson } from "@/lib/serializers";
import {
  isUuid,
  jsonError,
  parseBody,
  prismaErrorCode,
  requireAccount,
  serverError,
  validate,
} from "@/lib/api-helpers";
import { loadServices } from "@/lib/appointment-pricing";

type RouteContext = { params: Promise<{ id: string }> };

const NOT_FOUND = "Appointment not found.";

// ---------------------------------------------------------------------------
// PATCH /api/appointments/[id]
// ---------------------------------------------------------------------------

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const patch = await parseBody(request, appointmentPatchSchema);
  if ("response" in patch) return patch.response;
  const { startTime, endTime, status, serviceIds } = patch.data;

  try {
    const existing = await prisma.appointment.findFirst({
      where: { id, ownerId: auth.ownerId },
      select: { startTime: true, endTime: true, status: true },
    });
    if (!existing) return jsonError(404, NOT_FOUND);

    const times = validate(
      {
        startTime: startTime ?? existing.startTime.toISOString(),
        endTime: endTime ?? existing.endTime.toISOString(),
      },
      appointmentTimesSchema,
    );
    if ("response" in times) return times.response;

    const services = serviceIds ? await loadServices(auth.ownerId, serviceIds) : null;
    if (services && "response" in services) return services.response;

    const row = await prisma.appointment.update({
      where: { id, ownerId: auth.ownerId },
      data: {
        startTime: new Date(times.data.startTime),
        endTime: new Date(times.data.endTime),
        // A NEW status set by staff clears "Cancelled by client": if staff
        // re-book it or cancel it themselves, it's no longer the client's
        // cancellation. Saving with the same status keeps the flag.
        ...(status ? { status } : {}),
        ...(status && status !== existing.status ? { cancelledByClient: false } : {}),
        ...(services
          ? { totalPrice: services.total, services: { deleteMany: {}, create: services.lines } }
          : {}),
      },
      include: appointmentInclude,
    });
    return NextResponse.json({ appointment: toAppointmentJson(row) });
  } catch (error) {
    if (prismaErrorCode(error) === "P2025") return jsonError(404, NOT_FOUND);
    return serverError("PATCH /api/appointments/[id]", error);
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/appointments/[id]
// ---------------------------------------------------------------------------

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  try {
    await prisma.appointment.delete({ where: { id, ownerId: auth.ownerId } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (prismaErrorCode(error) === "P2025") return jsonError(404, NOT_FOUND);
    return serverError("DELETE /api/appointments/[id]", error);
  }
}
