/*
 * File: prisma/seed.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Isaac Jenkins
 * Date: 2026-11-26
 * Description: Fills the database with demo data. Run it with
 * "npx prisma db seed --config prisma7.config.ts". It takes no input apart from
 * DATABASE_URL in .env and the sample clients in prisma/sample-data.ts. It
 * creates (or reuses) a demo salon owner, admin@groomly.test (ADMIN), with the
 * default price list, plus a demo employee, staff@groomly.test (STAFF), who
 * works in that salon. Both use the password ChangeMe123!. It then adds the
 * sample clients and their dogs to the salon, but only the first time. Every
 * step is safe to repeat. The output is the seeded accounts and data, and a
 * log line naming them.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../lib/generated/prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { DEFAULT_SERVICES } from "../lib/default-services";
import { normalizePhone } from "../lib/clients";
import { SAMPLE_CLIENTS } from "./sample-data";

const prisma = new PrismaClient({
  adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  // ---- Demo salon owner (ADMIN): owns the salon's data and price list ----
  const owner = await prisma.user.upsert({
    where: { email: "admin@groomly.test" },
    update: {},
    create: {
      name: "Demo Groomer",
      email: "admin@groomly.test",
      passwordHash: await bcrypt.hash("ChangeMe123!", 12),
      role: "ADMIN",
      services: { create: DEFAULT_SERVICES },
    },
  });

  // ---- Demo employee (STAFF): works on the owner's data, can't change prices ----
  const employee = await prisma.user.upsert({
    where: { email: "staff@groomly.test" },
    update: {},
    create: {
      name: "Demo Employee",
      email: "staff@groomly.test",
      passwordHash: await bcrypt.hash("ChangeMe123!", 12),
      role: "STAFF",
      salonOwnerId: owner.id,
    },
  });

  // ---- Demo clients and dogs (prisma/sample-data.ts), only added once ----
  const hasClient = await prisma.client.findFirst({
    where: { ownerId: owner.id },
  });
  if (!hasClient) {
    for (const { dogs, ...client } of SAMPLE_CLIENTS) {
      await prisma.client.create({
        data: {
          ...client,
          ownerId: owner.id,
          phone: normalizePhone(client.phone), // phones are stored as digits
          notes: client.notes || null,
          dogs: {
            create: dogs.map((dog) => ({
              ...dog,
              ownerId: owner.id,
              birthDate: new Date(`${dog.birthDate}T00:00:00.000Z`),
              vaccinationExpiry: new Date(`${dog.vaccinationExpiry}T00:00:00.000Z`),
              allergies: dog.allergies || null,
            })),
          },
        },
      });
    }
  }
  console.log("Seeded demo owner:", owner.email, "and employee:", employee.email);
}

main().finally(() => prisma.$disconnect());
