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
  // One demo account that owns its own sample data.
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

  // Demo clients and dogs (prisma/sample-data.ts), only added once.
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
  console.log("Seeded demo account:", owner.email);
}

main().finally(() => prisma.$disconnect());
