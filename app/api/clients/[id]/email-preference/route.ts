/*
 * File: app/api/clients/[id]/email-preference/route.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Lets staff opt a client in or out of reminder emails from the
 * client's page, e.g. to opt them back in after they used the "Opt out" link
 * in an email, or to opt them out when they ask by phone. The input is the
 * client id in the URL and a JSON body { "optedOut": true | false }. Like
 * every client route, it only changes clients that belong to the signed-in
 * account. Output is the updated client. Responses: 200, 400 invalid body,
 * 401 signed out, 404 not this account's client.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { toClientJson } from "@/lib/serializers";
import { isUuid, jsonError, parseBody, prismaErrorCode, requireAccount, serverError } from "@/lib/api-helpers";

type RouteContext = { params: Promise<{ id: string }> };

const NOT_FOUND = "Client not found.";

const bodySchema = z.object({ optedOut: z.boolean("Send optedOut as true or false.") }).strict();

export async function PUT(request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const parsed = await parseBody(request, bodySchema);
  if ("response" in parsed) return parsed.response;
  const { optedOut } = parsed.data;

  try {
    const row = await prisma.client.update({
      where: { id, ownerId: auth.ownerId }, // only this account's clients
      data: {
        emailOptOut: optedOut,
        // Record when they opted out; clear it when they opt back in
        emailOptOutAt: optedOut ? new Date() : null,
      },
    });
    return NextResponse.json({ client: toClientJson(row) });
  } catch (error) {
    if (prismaErrorCode(error) === "P2025") return jsonError(404, NOT_FOUND);
    return serverError("PUT /api/clients/[id]/email-preference", error);
  }
}
