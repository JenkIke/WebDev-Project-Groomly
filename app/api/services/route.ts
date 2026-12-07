/*
 * File: app/api/services/route.ts
 * Author: Evgeny Kutepov
 * Description: GET returns the signed-in account's active services (name,
 * price, length), sorted by name, for the appointment details form.
 * Responses: 401 signed out.
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import type { ServiceOption } from "@/lib/booking";
import { requireUserId, serverError } from "@/lib/api-helpers";

export async function GET() {
  const auth = await requireUserId();
  if ("response" in auth) return auth.response;

  try {
    const rows = await prisma.service.findMany({
      where: { ownerId: auth.userId, active: true },
      orderBy: { name: "asc" },
    });
    const services: ServiceOption[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      basePrice: row.basePrice.toNumber(),
      durationMin: row.durationMin,
    }));
    return NextResponse.json({ services });
  } catch (error) {
    return serverError("GET /api/services", error);
  }
}
