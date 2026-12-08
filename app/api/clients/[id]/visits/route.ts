/*
 * File: app/api/clients/[id]/visits/route.ts
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: GET returns the visit history for one client: every
 * appointment for any of their dogs (past and upcoming), newest first, with
 * services, status and visit notes. Shown on the client's page so things
 * like "lice found" are remembered for next time. Limited to the latest 200.
 * Responses: 401 signed out, 404 when the client isn't this account's.
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { appointmentInclude, toAppointmentJson } from "@/lib/serializers";
import { isUuid, jsonError, requireAccount, serverError } from "@/lib/api-helpers";

type RouteContext = { params: Promise<{ id: string }> };

const NOT_FOUND = "Client not found.";
const HISTORY_LIMIT = 200;

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  try {
    const client = await prisma.client.findFirst({ where: { id, ownerId: auth.ownerId }, select: { id: true } });
    if (!client) return jsonError(404, NOT_FOUND);

    const rows = await prisma.appointment.findMany({
      where: { ownerId: auth.ownerId, dog: { clientId: id } },
      orderBy: { startTime: "desc" },
      take: HISTORY_LIMIT,
      include: appointmentInclude,
    });
    return NextResponse.json({ appointments: rows.map(toAppointmentJson) });
  } catch (error) {
    return serverError("GET /api/clients/[id]/visits", error);
  }
}
