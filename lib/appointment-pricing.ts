/*
 * File: lib/appointment-pricing.ts
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: Shared by the appointment routes. Looks up the chosen services
 * in the signed-in account's price list and returns the price lines to save
 * with the appointment plus their total, or a 400 response if any service
 * isn't this account's.
 */
import type { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError } from "@/lib/api-helpers";

export async function loadServices(
  ownerId: string,
  serviceIds: string[],
): Promise<{ lines: { serviceId: string; price: number }[]; total: number } | { response: NextResponse }> {
  const uniqueIds = [...new Set(serviceIds)];
  if (uniqueIds.length === 0) return { lines: [], total: 0 };

  const rows = await prisma.service.findMany({
    where: { id: { in: uniqueIds }, ownerId },
    select: { id: true, basePrice: true },
  });
  if (rows.length !== uniqueIds.length) {
    return { response: jsonError(400, "One of the services wasn't found.", { serviceIds: ["Choose a valid service."] }) };
  }

  const lines = rows.map((row) => ({ serviceId: row.id, price: row.basePrice.toNumber() }));
  const total = lines.reduce((sum, line) => sum + line.price, 0);
  return { lines, total };
}
