/*
 * File: app/api/users/route.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: REST endpoint for the salon's staff accounts (Account and login
 * service, /admin/staff page). Both methods are for the salon owner (ADMIN)
 * only; employees get 403. GET returns the owner and every employee of their
 * salon (name, email, role, on/off, created date), owner first. POST takes
 * { name, email, password }, checks it with staffCreateSchema, hashes the
 * password with bcrypt and creates an employee (STAFF) account linked to the
 * owner's salon, so the employee can log in at /login and work on the salon's
 * calendar, clients and dogs. Responses: 201 with the new account, 400 invalid
 * input, 401 signed out, 403 not the owner, 409 email already used.
 */
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { staffCreateSchema } from "@/lib/validation";
import { staffSelect, toStaffJson } from "@/lib/admin";
import { jsonError, parseBody, prismaErrorCode, requireAdmin, serverError } from "@/lib/api-helpers";

/** Same cost as sign-up (app/signup/actions.ts). */
const BCRYPT_ROUNDS = 12;

// ---------------------------------------------------------------------------
// GET /api/users
// ---------------------------------------------------------------------------

export async function GET() {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  try {
    const rows = await prisma.user.findMany({
      // the owner themself, plus everyone they added
      where: { OR: [{ id: auth.ownerId }, { salonOwnerId: auth.ownerId }] },
      select: staffSelect,
      orderBy: [{ role: "asc" }, { name: "asc" }], // ADMIN sorts before STAFF
    });
    return NextResponse.json({ users: rows.map(toStaffJson) });
  } catch (error) {
    return serverError("GET /api/users", error);
  }
}

// ---------------------------------------------------------------------------
// POST /api/users (add an employee)
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, staffCreateSchema);
  if ("response" in parsed) return parsed.response;
  const { name, email, password } = parsed.data;

  try {
    const row = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
        role: "STAFF",
        salonOwnerId: auth.ownerId, // works on this owner's data
      },
      select: staffSelect,
    });
    return NextResponse.json({ user: toStaffJson(row) }, { status: 201 });
  } catch (error) {
    // P2002 = User.email is unique across every salon
    if (prismaErrorCode(error) === "P2002") {
      return jsonError(409, "An account with that email already exists.", { email: ["Use a different email."] });
    }
    return serverError("POST /api/users", error);
  }
}
