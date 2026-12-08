/*
 * File: app/api/appointments/route.ts
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: REST endpoint for the appointment collection (Appointment
 * scheduling service). GET takes ?from= and ?to= (ISO timestamps, at most
 * 62 days apart) and returns the signed-in account's appointments that
 * overlap that range, with the dog, owner and services. POST takes
 * { dogId, startTime, endTime, serviceIds? }, checks the dog and services
 * belong to the account, prices the appointment from the services and
 * returns it with status 201. Responses: 400 invalid input, 401 signed out,
 * 404 when the dog doesn't exist in this account.
 */
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { MAX_RANGE_DAYS } from "@/lib/booking";
import { appointmentCreateSchema } from "@/lib/validation";
import { appointmentInclude, toAppointmentJson } from "@/lib/serializers";
import { jsonError, parseBody, requireAccount, serverError } from "@/lib/api-helpers";
import { loadServices } from "@/lib/appointment-pricing";

// ---------------------------------------------------------------------------
// GET /api/appointments?from=&to=
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const from = new Date(request.nextUrl.searchParams.get("from") ?? "");
  const to = new Date(request.nextUrl.searchParams.get("to") ?? "");
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) {
    return jsonError(400, "Give a valid ?from= and ?to= date range.");
  }
  if (to.getTime() - from.getTime() > MAX_RANGE_DAYS * 86_400_000) {
    return jsonError(400, `Ask for at most ${MAX_RANGE_DAYS} days at a time.`);
  }

  try {
    const rows = await prisma.appointment.findMany({
      // Overlaps the range: starts before it ends, ends after it starts.
      where: { ownerId: auth.ownerId, startTime: { lt: to }, endTime: { gt: from } },
      orderBy: { startTime: "asc" },
      include: appointmentInclude,
    });
    return NextResponse.json({ appointments: rows.map(toAppointmentJson) });
  } catch (error) {
    return serverError("GET /api/appointments", error);
  }
}

// ---------------------------------------------------------------------------
// POST /api/appointments
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, appointmentCreateSchema);
  if ("response" in parsed) return parsed.response;
  const { dogId, startTime, endTime, serviceIds } = parsed.data;

  try {
    const dog = await prisma.dog.findFirst({ where: { id: dogId, ownerId: auth.ownerId }, select: { id: true } });
    if (!dog) return jsonError(404, "Dog not found.");

    const services = await loadServices(auth.ownerId, serviceIds);
    if ("response" in services) return services.response;

    const row = await prisma.appointment.create({
      data: {
        ownerId: auth.ownerId,
        dogId,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        totalPrice: services.total,
        services: { create: services.lines },
      },
      include: appointmentInclude,
    });
    return NextResponse.json({ appointment: toAppointmentJson(row) }, { status: 201 });
  } catch (error) {
    return serverError("POST /api/appointments", error);
  }
}
