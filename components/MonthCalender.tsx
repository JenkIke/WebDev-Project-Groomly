/*
 * File: components/MonthCalender.tsx
 * Author: Evgeny Kutepov
 * Date: 2026-11-26
 * Description: The month calendar shown on the dashboard (/). Inputs are the month on
 * screen, which the arrow buttons and Today button change, and the day the
 * user clicks. For the visible weeks it asks GET /api/appointments (through
 * lib/api-client.ts) for the salon's appointments, cancelling the request if
 * the month changes first. Each day shows up to three coloured appointment
 * chips plus a "+ more" count, and clicking a day opens a panel listing that
 * day's appointments with time, dog, owner, phone, status and notes. The
 * output is the calendar grid and day panel, with a message if the
 * appointments could not be loaded.
 */
"use client";

import { useEffect, useState } from "react";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  isSameDay,
  isWeekend,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, PawPrint, Phone, StickyNote, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { listAppointments } from "@/lib/api-client";
import { APPOINTMENT_STATUS_LABELS, type CalendarAppointment } from "@/lib/booking";

/** An appointment from the API, with its times as Dates and a one-line service label. */
type MonthAppointment = CalendarAppointment & { startDate: Date; endDate: Date; service: string };

function toMonthAppointment(a: CalendarAppointment): MonthAppointment {
  return {
    ...a,
    startDate: new Date(a.startTime),
    endDate: new Date(a.endTime),
    service: a.services.length > 0 ? a.services.map((s) => s.name).join(", ") : "Appointment",
  };
}

const chipColours = [
  "border-sky-500 bg-sky-50 text-sky-900",
  "border-emerald-500 bg-emerald-50 text-emerald-900",
  "border-amber-500 bg-amber-50 text-amber-900",
  "border-violet-500 bg-violet-50 text-violet-900",
  "border-rose-500 bg-rose-50 text-rose-900",
];

function colourForService(service: string) {
  let sum = 0;
  for (const letter of service.toLowerCase()) sum += letter.charCodeAt(0);
  return chipColours[sum % chipColours.length];
}

const MAX_SHOWN = 3;

const MonthCalender = () => {
  const [month, setMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [appointments, setAppointments] = useState<MonthAppointment[]>([]);
  const [loadError, setLoadError] = useState(false);

  const gridStart = startOfWeek(startOfMonth(month));
  const gridEnd = endOfWeek(endOfMonth(month));
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  // ---- Load the real appointments for every day on screen (same API as /appointments) ----
  const monthKey = startOfMonth(month).getTime();
  useEffect(() => {
    const controller = new AbortController();
    const shownMonth = new Date(monthKey);
    const from = startOfWeek(shownMonth);
    const to = addDays(endOfWeek(endOfMonth(shownMonth)), 1); // up to the end of the last day shown
    listAppointments(from, to, controller.signal)
      .then((data) => {
        setAppointments(data.map(toMonthAppointment));
        setLoadError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [monthKey]);

  function getAppointmentsForDay(day: Date): MonthAppointment[] {
    return appointments
      .filter((a) => isSameDay(a.startDate, day))
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  }

  const selectedAppointments = selectedDay ? getAppointmentsForDay(selectedDay) : [];

  const weeks = days.length / 7;

  const countThisMonth = appointments.filter(
    (a) => a.status !== "CANCELLED" && isSameMonth(a.startDate, month),
  ).length;

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <div className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b bg-linear-to-r from-sky-50 via-background to-violet-50 px-4 py-2">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <CalendarDays className="size-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold leading-tight">{format(month, "MMMM yyyy")}</h2>
            <p className="text-xs text-muted-foreground">
              {loadError
                ? "Couldn't load appointments"
                : countThisMonth === 0
                  ? "No appointments this month"
                  : `${countThisMonth} appointment${countThisMonth === 1 ? "" : "s"} this month`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-lg"
            aria-label="Previous month"
            onClick={() => setMonth((m) => subMonths(m, 1))}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              setMonth(new Date());
              setSelectedDay(new Date());
            }}
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="icon-lg"
            aria-label="Next month"
            onClick={() => setMonth((m) => addMonths(m, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-7 border-b bg-muted/50">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name, i) => (
          <div
            key={name}
            className={cn(
              "px-2 py-2 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground",
              (i === 0 || i === 6) && "text-rose-500/80",
            )}
          >
            {name}
          </div>
        ))}
      </div>

      <div
        className="grid min-h-0 flex-1 grid-cols-7 gap-px bg-border"
        style={{ gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))` }}
      >
        {days.map((day) => {
          const inMonth = isSameMonth(day, month);
          const today = isToday(day);
          const selected = selectedDay !== null && isSameDay(day, selectedDay);
          const dayAppointments = getAppointmentsForDay(day);
          const hidden = dayAppointments.length - MAX_SHOWN;

          return (
            <button
              type="button"
              key={day.toISOString()}
              onClick={() => {
                setSelectedDay(day);
                if (!inMonth) setMonth(day);
              }}
              aria-pressed={selected}
              aria-label={`${format(day, "EEEE, MMMM d")}, ${dayAppointments.length} appointment${dayAppointments.length === 1 ? "" : "s"}`}
              className={cn(
                "group flex min-h-0 flex-col gap-1 overflow-hidden bg-background p-1.5 text-left outline-none transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                isWeekend(day) && "bg-muted/30",
                !inMonth && "bg-muted/60 text-muted-foreground/50",
                today && "bg-sky-50/70",
                selected && "bg-violet-50 ring-2 ring-violet-400 ring-inset",
              )}
            >
              <span
                className={cn(
                  "flex size-7 items-center justify-center self-end rounded-full text-sm font-medium",
                  today && "bg-primary font-semibold text-primary-foreground shadow",
                )}
              >
                {day.getDate()}
              </span>

              {dayAppointments.slice(0, MAX_SHOWN).map((a) => (
                <div
                  key={a.id}
                  title={`${a.dogName} (${a.breed}): ${a.service}, ${format(a.startDate, "h:mm a")} to ${format(a.endDate, "h:mm a")}`}
                  className={cn(
                    "flex items-center gap-1 truncate rounded-md border-l-4 px-1.5 py-0.5 text-xs shadow-xs",
                    colourForService(a.service),
                    !inMonth && "opacity-50",
                    a.status === "CANCELLED" && "line-through opacity-60",
                  )}
                >
                  <PawPrint className="size-3 shrink-0" />
                  <span className="font-semibold">{format(a.startDate, "h:mm")}</span>
                  <span className="truncate">{a.dogName}</span>
                  {a.notes.length > 0 && <StickyNote className="size-3 shrink-0" aria-label="Has notes" />}
                </div>
              ))}

              {hidden > 0 && (
                <span className="px-1 text-xs font-medium text-muted-foreground">+{hidden} more</span>
              )}
            </button>
          );
        })}
      </div>

      {selectedDay && (
        <div className="max-h-[40%] shrink-0 overflow-y-auto border-t bg-card px-4 py-3 shadow-[0_-4px_12px_-6px_rgb(0_0_0/0.15)]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="font-semibold">{format(selectedDay, "EEEE, MMMM d")}</h3>
            <Button variant="ghost" size="icon-lg" aria-label="Close day details" onClick={() => setSelectedDay(null)}>
              <X />
            </Button>
          </div>

          {selectedAppointments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No appointments on this day.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {selectedAppointments.map((a) => (
                <li key={a.id} className={cn("rounded-lg border-l-4 p-3 text-sm", colourForService(a.service))}>
                  <p className="flex items-center gap-1.5 font-semibold">
                    <PawPrint className="size-4 shrink-0" />
                    {a.dogName} <span className="font-normal opacity-75">({a.breed})</span>
                  </p>
                  <p className="capitalize">{a.service}</p>
                  <p className="mt-1 flex items-center gap-1.5 opacity-80">
                    <Clock className="size-3.5 shrink-0" />
                    {format(a.startDate, "h:mm a")} to {format(a.endDate, "h:mm a")}
                  </p>
                  <p className="flex items-center gap-1.5 opacity-80">
                    <Phone className="size-3.5 shrink-0" />
                    {a.clientName}, {a.clientPhone}
                  </p>
                  {a.status !== "BOOKED" && (
                    <p className="mt-1 font-medium">{APPOINTMENT_STATUS_LABELS[a.status]}</p>
                  )}
                  {a.notes.map((note) => (
                    <p key={note.id} className="mt-1 flex gap-1.5 rounded bg-amber-50/80 px-1.5 py-1 text-amber-950">
                      <StickyNote className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                      <span className="whitespace-pre-line">{note.body}</span>
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default MonthCalender;
