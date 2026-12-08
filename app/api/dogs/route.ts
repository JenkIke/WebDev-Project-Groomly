/*
 * File: app/api/dogs/route.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: REST endpoint for the dog collection (Dog profiles service).
 * GET takes either ?clientId= (that client's dogs) or ?q= (search by dog
 * name, breed or owner name, used when booking an appointment) and returns
 * up to 20 dogs with their owner's name. POST takes a JSON dog body that
 * includes clientId, checks the client belongs to the signed-in account,
 * validates the fields with Zod and creates the dog, returning it with
 * status 201. Responses: 400 invalid input, 401 signed out, 404 when the
 * client doesn't exist in this account.
 */
import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { DogWithOwner } from "@/lib/clients";
import { dogCreateSchema } from "@/lib/validation";
import { toDogData, toDogJson } from "@/lib/serializers";
import { isUuid, jsonError, parseBody, requireAccount, serverError } from "@/lib/api-helpers";

/** Most dogs a search returns (enough for a booking picker). */
const DOG_SEARCH_LIMIT = 20;

// ---------------------------------------------------------------------------
// GET /api/dogs?clientId=  or  /api/dogs?q=
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const clientId = request.nextUrl.searchParams.get("clientId");
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim();

  const where: Prisma.DogWhereInput = { ownerId: auth.ownerId };
  if (clientId !== null) {
    if (!isUuid(clientId)) return NextResponse.json({ dogs: [] });
    where.clientId = clientId;
  }
  if (query !== "") {
    // Every word must match the dog's name, breed or owner's name ("bella gold").
    where.AND = query
      .split(/\s+/)
      .slice(0, 5)
      .map((word) => {
        const contains = { contains: word, mode: "insensitive" as const };
        return {
          OR: [
            { name: contains },
            { breed: contains },
            { client: { firstName: contains } },
            { client: { lastName: contains } },
          ],
        };
      });
  }

  try {
    const rows = await prisma.dog.findMany({
      where,
      orderBy: { name: "asc" },
      take: DOG_SEARCH_LIMIT,
      include: { client: { select: { id: true, firstName: true, lastName: true } } },
    });
    const dogs: DogWithOwner[] = rows.map((row) => ({ ...toDogJson(row), client: row.client }));
    return NextResponse.json({ dogs });
  } catch (error) {
    return serverError("GET /api/dogs", error);
  }
}

// ---------------------------------------------------------------------------
// POST /api/dogs
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, dogCreateSchema);
  if ("response" in parsed) return parsed.response;
  const { clientId, ...dogInput } = parsed.data;

  try {
    // The owner must be one of this account's clients.
    const client = await prisma.client.findFirst({
      where: { id: clientId, ownerId: auth.ownerId },
      select: { id: true },
    });
    if (!client) return jsonError(404, "Client not found.");

    const row = await prisma.dog.create({
      data: { ...toDogData(dogInput), clientId, ownerId: auth.ownerId },
    });
    return NextResponse.json({ dog: toDogJson(row) }, { status: 201 });
  } catch (error) {
    return serverError("POST /api/dogs", error);
  }
}
