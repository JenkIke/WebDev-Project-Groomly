/*
 * File: components/clients/VisitHistory.tsx
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: The "Visit history" section on a client's page. Loads every
 * appointment for the client's dogs (GET /api/clients/[id]/visits), newest
 * first, and shows the date, dog, services, status and visit notes of each,
 * so things found during a groom (lice, fleas, a skin problem) are
 * remembered next time. Notes can be added or deleted right here. A filter
 * shows only the visits that have notes.
 */
"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { CalendarDays, PawPrint, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VisitNotes } from "@/components/appointments/VisitNotes";
import { getClientVisits } from "@/lib/api-client";
import { appointmentStatusLabel, type AppointmentStatus, type CalendarAppointment } from "@/lib/booking";
import { cn } from "@/lib/utils";

const STATUS_BADGES: Record<AppointmentStatus, string> = {
  BOOKED: "bg-sky-100 text-sky-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-zinc-100 text-zinc-600",
  NO_SHOW: "bg-rose-100 text-rose-800",
};

export function VisitHistory({ clientId }: { clientId: string }) {
  const [visits, setVisits] = useState<CalendarAppointment[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [onlyWithNotes, setOnlyWithNotes] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getClientVisits(clientId, controller.signal)
      .then((data) => {
        setVisits(data);
        setLoadError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [clientId, reloadCount]);

  const noteCount = visits?.reduce((sum, v) => sum + v.notes.length, 0) ?? 0;
  const shown = (visits ?? []).filter((v) => !onlyWithNotes || v.notes.length > 0);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          Visit history{" "}
          {visits && (
            <span className="font-normal text-muted-foreground">
              ({visits.length} {visits.length === 1 ? "visit" : "visits"}, {noteCount}{" "}
              {noteCount === 1 ? "note" : "notes"})
            </span>
          )}
        </h2>
        {noteCount > 0 && (
          <Button
            variant={onlyWithNotes ? "default" : "outline"}
            size="sm"
            aria-pressed={onlyWithNotes}
            onClick={() => setOnlyWithNotes((on) => !on)}
          >
            <StickyNote /> Only visits with notes
          </Button>
        )}
      </div>

      {loadError ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-center text-sm">
          <p>Couldn&apos;t load the visit history.</p>
          <Button variant="outline" size="sm" onClick={() => setReloadCount((c) => c + 1)}>
            Try again
          </Button>
        </div>
      ) : visits === null ? (
        <p className="text-sm text-muted-foreground">Loading visits...</p>
      ) : visits.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No visits yet. Book one by dragging a dog onto the Appointments calendar.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {shown.map((visit) => {
            const start = new Date(visit.startTime);
            const end = new Date(visit.endTime);
            return (
              <li key={visit.id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:gap-4">
                {/* ---- When, which dog, what was done ---- */}
                <div className="flex shrink-0 flex-col gap-1 text-sm sm:w-56">
                  <p className="flex items-center gap-1.5 font-medium">
                    <CalendarDays className="size-4 text-muted-foreground" />
                    {format(start, "EEE, MMM d, yyyy")}
                  </p>
                  <p className="pl-5.5 text-muted-foreground">
                    {format(start, "h:mm a")} – {format(end, "h:mm a")}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <PawPrint className="size-4 text-muted-foreground" />
                    {visit.dogName}
                  </p>
                  <p className="pl-5.5 text-muted-foreground">
                    {visit.services.length > 0 ? visit.services.map((s) => s.name).join(", ") : "No services picked"}
                  </p>
                  <span
                    className={cn(
                      "ml-5.5 w-fit rounded-full px-2 py-0.5 text-xs font-medium",
                      STATUS_BADGES[visit.status],
                    )}
                  >
                    {appointmentStatusLabel(visit) /* "Cancelled by client" when they used the email link */}
                  </span>
                </div>

                {/* ---- Notes ---- */}
                <div className="min-w-0 flex-1">
                  <VisitNotes
                    compact
                    appointmentId={visit.id}
                    notes={visit.notes}
                    onChange={(notes) =>
                      setVisits((list) => list?.map((v) => (v.id === visit.id ? { ...v, notes } : v)) ?? null)
                    }
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
