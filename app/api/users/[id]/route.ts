/*
 * File: app/api/users/[id]/route.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: REST endpoint for one employee account. Both methods are for
 * the salon owner (ADMIN) only and only reach employees of their own salon;
 * the owner's own account and other salons' accounts answer 404. PATCH takes
 * any of { name, email, active, password }: active false turns the account
 * off (the employee is locked out on their next request), and a password is
 * hashed with bcrypt before it is saved. DELETE removes the account, unless
 * the employee has written visit notes, which must keep their author; then the
 * owner should turn the account off instead. Responses: 200 with the account,
 * 204 after a delete, 400 invalid input, 401 signed out, 403 not the owner,
 * 404 not found, 409 email already used or the employee has notes.
 */
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { staffPatchSchema } from "@/lib/validation";
import { staffSelect, toStaffJson } from "@/lib/admin";
import { isUuid, jsonError, parseBody, prismaErrorCode, requireAdmin, serverError } from "@/lib/api-helpers";

type RouteContext = { params: Promise<{ id: string }> };

const NOT_FOUND = "Employee not found.";

/** Same cost as sign-up (app/signup/actions.ts). */
const BCRYPT_ROUNDS = 12;

// ---------------------------------------------------------------------------
// PATCH /api/users/[id]
// ---------------------------------------------------------------------------

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  const parsed = await parseBody(request, staffPatchSchema);
  if ("response" in parsed) return parsed.response;
  const { password, ...fields } = parsed.data;

  try {
    const row = await prisma.user.update({
      // salonOwnerId: only this owner's employees, never the owner's own row
      where: { id, salonOwnerId: auth.ownerId },
      data: {
        ...fields,
        ...(password ? { passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS) } : {}),
      },
      select: staffSelect,
    });
    return NextResponse.json({ user: toStaffJson(row) });
  } catch (error) {
    const code = prismaErrorCode(error);
    if (code === "P2025") return jsonError(404, NOT_FOUND);
    if (code === "P2002") {
      return jsonError(409, "An account with that email already exists.", { email: ["Use a different email."] });
    }
    return serverError("PATCH /api/users/[id]", error);
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/users/[id]
// ---------------------------------------------------------------------------

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  try {
    await prisma.user.delete({ where: { id, salonOwnerId: auth.ownerId } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const code = prismaErrorCode(error);
    if (code === "P2025") return jsonError(404, NOT_FOUND);
    // P2003 = visit notes still name this employee as their author
    if (code === "P2003") {
      return jsonError(409, "This employee has written visit notes, so the account can't be deleted. Turn it off instead.");
    }
    return serverError("DELETE /api/users/[id]", error);
  }
}
