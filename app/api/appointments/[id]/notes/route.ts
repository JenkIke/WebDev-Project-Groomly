/*
 * File: app/api/appointments/[id]/notes/route.ts
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: POST adds a visit note to one appointment, e.g. "Found lice
 * behind the ears, told the owner". The body is { body } (1 to 2000
 * characters). The note is saved with the signed-in user as its author and
 * shows in the appointment panel and the client's visit history. Responses:
 * 201 with the note, 400 invalid input, 401 signed out, 404 when the
 * appointment isn't this account's.
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { visitNoteSchema } from "@/lib/validation";
import { toVisitNoteJson } from "@/lib/serializers";
import { isUuid, jsonError, parseBody, requireAccount, serverError } from "@/lib/api-helpers";

type RouteContext = { params: Promise<{ id: string }> };

const NOT_FOUND = "Appointment not found.";

export async function POST(request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const parsed = await parseBody(request, visitNoteSchema);
  if ("response" in parsed) return parsed.response;

  try {
    const appointment = await prisma.appointment.findFirst({
      where: { id, ownerId: auth.ownerId },
      select: { id: true },
    });
    if (!appointment) return jsonError(404, NOT_FOUND);

    const row = await prisma.visitNote.create({
      data: { appointmentId: id, authorId: auth.userId, body: parsed.data.body },
      include: { author: { select: { name: true } } },
    });
    return NextResponse.json({ note: toVisitNoteJson(row) }, { status: 201 });
  } catch (error) {
    return serverError("POST /api/appointments/[id]/notes", error);
  }
}
