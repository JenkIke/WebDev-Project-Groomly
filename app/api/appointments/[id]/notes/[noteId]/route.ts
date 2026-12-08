/*
 * File: app/api/appointments/[id]/notes/[noteId]/route.ts
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: DELETE removes one visit note from an appointment (for a note
 * written by mistake). Only notes on this account's appointments can be
 * deleted. Responses: 204 deleted, 401 signed out, 404 not found.
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isUuid, jsonError, requireAccount, serverError } from "@/lib/api-helpers";

type RouteContext = { params: Promise<{ id: string; noteId: string }> };

const NOT_FOUND = "Note not found.";

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAccount();
  if ("response" in auth) return auth.response;

  const { id, noteId } = await params;
  if (!isUuid(id) || !isUuid(noteId)) return jsonError(404, NOT_FOUND);

  try {
    const { count } = await prisma.visitNote.deleteMany({
      where: { id: noteId, appointmentId: id, appointment: { ownerId: auth.ownerId } },
    });
    if (count === 0) return jsonError(404, NOT_FOUND);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return serverError("DELETE /api/appointments/[id]/notes/[noteId]", error);
  }
}
