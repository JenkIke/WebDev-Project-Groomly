/*
 * File: app/api/services/route.ts
 * Author: Evgeny Kutepov
 * Edited by: Isaac Jenkins (owner-only POST, 2026-12-07)
 * Date: 2026-12-06
 * Description: REST endpoint for the salon's service price list. GET (owner
 * and employees) returns the salon's active services (name, price, length),
 * sorted by name, for the appointment details form; the owner can add ?all=1
 * to also get hidden (inactive) services for the /admin/services page. POST
 * (owner only) takes { name, basePrice, durationMin, active? }, checks it with
 * serviceInputSchema and adds the service to the salon's price list, returning
 * it with status 201. Responses: 400 invalid input, 401 signed out, 403 when an
 * employee tries to POST, 409 when the salon already has a service with that name.
 */
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { serviceInputSchema } from "@/lib/validation";
import { toServiceJson } from "@/lib/admin";
import { jsonError, parseBody, prismaErrorCode, requireAccount, requireAdmin, serverError } from "@/lib/api-helpers";

// ---------------------------------------------------------------------------
// GET /api/services (?all=1 for the owner: include hidden services)
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  // Only the owner manages hidden services, so only they can ask for them.
  const includeHidden = request.nextUrl.searchParams.get("all") === "1" && auth.role === "ADMIN";

  try {
    const rows = await prisma.service.findMany({
      where: { ownerId: auth.ownerId, ...(includeHidden ? {} : { active: true }) },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ services: rows.map(toServiceJson) });
  } catch (error) {
    return serverError("GET /api/services", error);
  }
}

// ---------------------------------------------------------------------------
// POST /api/services (owner only)
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, serviceInputSchema);
  if ("response" in parsed) return parsed.response;

  try {
    const row = await prisma.service.create({ data: { ...parsed.data, ownerId: auth.ownerId } });
    return NextResponse.json({ service: toServiceJson(row) }, { status: 201 });
  } catch (error) {
    // P2002 = the salon already has a service with this name (@@unique([ownerId, name]))
    if (prismaErrorCode(error) === "P2002") {
      return jsonError(409, "You already have a service with that name.", { name: ["Choose a different name."] });
    }
    return serverError("POST /api/services", error);
  }
}
