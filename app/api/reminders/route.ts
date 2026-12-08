
/*
 * File: app/api/reminders/route.ts
 * Author: Jedidiah Belayneh (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Provides an authenticated REST API endpoint for retrieving
 * appointment reminders belonging to the signed-in user. The endpoint
 * retrieves booked appointments within the previous and next 30 days
 * from the Prisma database. It processes each appointment to determine
 * its reminder status using shared reminder utility functions.
 * The output is a structured JSON response containing reminder records
 * and the time at which the data was retrieved.
 */

import { prisma } from "@/lib/db";
import { requireAccount, serverError } from "@/lib/api-helpers";
import {
  getReminderStatus,
  type ReminderResponse,
} from "@/lib/reminders";

export async function GET() {
  // ---- Authentication ----
  // Outside the try block (like the other routes), so Next.js can see this
  // route reads the session and never tries to prerender it at build time.
  const auth = await requireAccount();

  if ("response" in auth) {
    return auth.response;
  }

  // The salon's data: the owner's id, also for employees.
  const { ownerId } = auth;

  try {

    // ---- Define the appointment date range ----
    const now = new Date();
    const range = 30 * 24 * 60 * 60 * 1000;

    // ---- Retrieve appointments from the database ----
    // Scope appointments, dogs, clients and services to the signed-in account.
    const appointments = await prisma.appointment.findMany({
      where: {
        ownerId,
        status: "BOOKED",
        startTime: {
          gte: new Date(now.getTime() - range),
          lte: new Date(now.getTime() + range),
        },
        dog: {
          ownerId,
          client: {
            ownerId,
          },
        },
      },
      select: {
        id: true,
        startTime: true,
        reminderSentAt: true,
        dog: {
          select: {
            name: true,
            client: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
        services: {
          where: {
            service: {
              ownerId,
            },
          },
          select: {
            service: {
              select: {
                name: true,
              },
            },
          },
        },
      },
      orderBy: [
        { startTime: "asc" },
        { id: "asc" },
      ],
    });

    // ---- Process appointments into reminder records ----
    const result: ReminderResponse = {
      checkedAt: now.toISOString(),

      reminders: appointments.map((appointment) => {
        const client = appointment.dog.client;

        return {
          id: appointment.id,
          clientId: client.id,
          clientName: `${client.firstName} ${client.lastName}`,
          dogName: appointment.dog.name,
          email: client.email,

          services: appointment.services.map(
            ({ service }) => service.name
          ),

          startTime: appointment.startTime.toISOString(),

          reminderSentAt:
            appointment.reminderSentAt?.toISOString() ?? null,

          status: getReminderStatus(
            client.email,
            appointment.reminderSentAt,
            appointment.startTime,
            now
          ),
        };
      }),
    };

    // ---- Return the authenticated user's reminders ----
    // Prevent private appointment information from being cached.
    return Response.json(result, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });

  } catch (error) {
    // ---- Handle unexpected errors ----
    return serverError("GET /api/reminders", error);
  }
}
