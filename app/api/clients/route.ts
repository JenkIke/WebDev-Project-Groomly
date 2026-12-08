/*
 * File: app/api/clients/route.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: REST endpoint for the client collection (Client management
 * service). GET takes optional ?q= (search text) and ?page= query parameters,
 * searches the signed-in account's clients by name, email, phone digits or
 * dog name, and returns one page of 25 clients sorted by last name, with the
 * total count and each client's dog names. POST takes a JSON client body,
 * validates it with Zod and creates the client under the signed-in account,
 * returning it with status 201. Both methods return 401 when signed out and
 * 400 for invalid input. The count and page queries run in parallel.
 */
import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/db";
import { CLIENTS_PAGE_SIZE, digitsOnly, type ClientSummary } from "@/lib/clients";
import { clientInputSchema } from "@/lib/validation";
import { toClientData, toClientJson } from "@/lib/serializers";
import { parseBody, requireAccount, serverError } from "@/lib/api-helpers";

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

/**
 * Builds the search filter. Every word must match at least one field, so
 * "sarah thom" finds Sarah Thompson. Words with 3+ digits also match phones.
 */
function buildSearchFilter(query: string): Prisma.ClientWhereInput[] {
  const words = query.trim().split(/\s+/).filter(Boolean).slice(0, 5);
  return words.map((word) => {
    const contains = { contains: word, mode: "insensitive" as const };
    const anyField: Prisma.ClientWhereInput[] = [
      { firstName: contains },
      { lastName: contains },
      { email: contains },
      { dogs: { some: { name: contains } } },
    ];
    const digits = digitsOnly(word);
    if (digits.length >= 3) anyField.push({ phone: { contains: digits } });
    return { OR: anyField };
  });
}

// ---------------------------------------------------------------------------
// GET /api/clients?q=&page=
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const query = request.nextUrl.searchParams.get("q") ?? "";
  const requestedPage = Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const where: Prisma.ClientWhereInput = { ownerId: auth.ownerId, AND: buildSearchFilter(query) };

  try {
    const [total, rows] = await Promise.all([
      prisma.client.count({ where }),
      prisma.client.findMany({
        where,
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        skip: (page - 1) * CLIENTS_PAGE_SIZE,
        take: CLIENTS_PAGE_SIZE,
        include: { dogs: { select: { id: true, name: true }, orderBy: { name: "asc" } } },
      }),
    ]);

    const clients: ClientSummary[] = rows.map((row) => ({ ...toClientJson(row), dogs: row.dogs }));
    return NextResponse.json({ clients, total, page, pageSize: CLIENTS_PAGE_SIZE });
  } catch (error) {
    return serverError("GET /api/clients", error);
  }
}

// ---------------------------------------------------------------------------
// POST /api/clients
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, clientInputSchema);
  if ("response" in parsed) return parsed.response;

  try {
    const row = await prisma.client.create({
      data: { ...toClientData(parsed.data), ownerId: auth.ownerId },
    });
    return NextResponse.json({ client: toClientJson(row) }, { status: 201 });
  } catch (error) {
    return serverError("POST /api/clients", error);
  }
}
