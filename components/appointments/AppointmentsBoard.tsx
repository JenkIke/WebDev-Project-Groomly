/*
 * File: components/appointments/AppointmentsBoard.tsx
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: Main view of the /appointments page: a Google-Calendar-style
 * week grid with the clients sidebar on the right.
 * - Drag a dog (or a client with one dog) from the sidebar onto the grid to
 *   book a 1-hour appointment at that 15-minute slot (POST /api/appointments).
 * - Drag an appointment to move it (to another time or day), or drag its
 *   bottom edge to stretch or shrink it (PATCH /api/appointments/[id]).
 * - Click an appointment to pick services, change its status or delete it.
 * Changes show immediately and roll back with a message if the save fails.
 */
"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  addDays,
  addWeeks,
  differenceInCalendarDays,
  differenceInCalendarWeeks,
  differenceInMinutes,
  format,
  isSameDay,
  isSameMonth,
  startOfWeek,
} from "date-fns";
import { CalendarClock, ChevronLeft, ChevronRight, StickyNote, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ApiError,
  createAppointment,
  listAppointments,
  listServices,
  updateAppointment,
} from "@/lib/api-client";
import {
  DEFAULT_APPOINTMENT_MINUTES,
  SLOT_MINUTES,
  type AppointmentStatus,
  type CalendarAppointment,
  type ServiceOption,
} from "@/lib/booking";
import { WeekPicker } from "@/components/appointments/WeekPicker";
import { ClientPanel, type DraggedDog } from "@/components/appointments/ClientPanel";
import { AppointmentDetailSheet } from "@/components/appointments/AppointmentDetailSheet";
import {
  DAY_MINUTES,
  FIRST_HOUR,
  FIRST_MINUTE,
  GRID_HEIGHT_PX,
  HOUR_PX,
  PX_PER_MINUTE,
  clamp,
  layoutLanes,
  minuteToPx,
  minutesOfDay,
  slotDate,
  snapMinutes,
} from "@/components/appointments/week-layout";

/** Pointer must move this far before a press counts as a drag, not a click. */
const DRAG_THRESHOLD_PX = 4;
/** Distance from the top/bottom edge that auto-scrolls while dragging. */
const EDGE_SCROLL_PX = 40;

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  BOOKED: "border-sky-600 bg-sky-100 text-sky-950 hover:bg-sky-200",
  COMPLETED: "border-emerald-600 bg-emerald-100 text-emerald-950 hover:bg-emerald-200",
  CANCELLED: "border-zinc-400 bg-zinc-100 text-zinc-500 line-through hover:bg-zinc-200",
  NO_SHOW: "border-rose-500 bg-rose-100 text-rose-950 hover:bg-rose-200",
};

// ---------------------------------------------------------------------------
// The current minute, read only in the browser. Before hydration it is null,
// so the server and browser render the same thing (their clocks and time
// zones can differ). Ticks every 30 seconds to move the red "now" line.
// ---------------------------------------------------------------------------

const subscribeClock = (onTick: () => void) => {
  const timer = setInterval(onTick, 30_000);
  return () => clearInterval(timer);
};
const readClock = () => Math.floor(Date.now() / 60_000) * 60_000;
const readServerClock = () => null;

function useNow(): Date | null {
  const minute = useSyncExternalStore(subscribeClock, readClock, readServerClock);
  return minute === null ? null : new Date(minute);
}

/** Short time zone name for the gutter, e.g. "MST". */
function timeZoneLabel(date: Date): string {
  return (
    new Intl.DateTimeFormat("en-US", { timeZoneName: "short" })
      .formatToParts(date)
      .find((part) => part.type === "timeZoneName")?.value ?? ""
  );
}

function hourLabel(hour: number): string {
  return format(new Date(2000, 0, 1, hour), "h a");
}

// ---------------------------------------------------------------------------
// Drag state
// ---------------------------------------------------------------------------

/** Dragging an existing appointment: moving it, or stretching its bottom edge. */
type PointerDrag = {
  id: string;
  mode: "move" | "resize";
  startX: number;
  startY: number;
  moved: boolean;
  grabOffsetMin: number; // move: where in the block it was grabbed
  durationMin: number;
  dayIndex: number;
  startMin: number;
};

/** Where an appointment is drawn while it's being dragged. */
type DragTimes = { id: string; start: Date; end: Date };

/** The shaded box showing where a dog from the sidebar will land. */
type DropPreview = { dayIndex: number; startMin: number };

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function AppointmentsBoard() {
  const now = useNow();
  const [weekOffset, setWeekOffset] = useState(0);
  const weekStart = now ? startOfWeek(addWeeks(now, weekOffset)) : null;
  const weekKey = weekStart?.getTime() ?? 0;

  const [appointments, setAppointments] = useState<CalendarAppointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const gridRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const draggedDog = useRef<DraggedDog | null>(null);
  const [dropPreview, setDropPreview] = useState<DropPreview | null>(null);
  const pointerDrag = useRef<PointerDrag | null>(null);
  const [dragTimes, setDragTimes] = useState<DragTimes | null>(null);
  const dragTimesRef = useRef<DragTimes | null>(null);

  function showNotice(message: string) {
    clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(() => setNotice(null), 6000);
  }

  // ---- Load the week's appointments ----
  useEffect(() => {
    if (!weekKey) return;
    const controller = new AbortController();
    const from = new Date(weekKey);
    listAppointments(from, addDays(from, 7), controller.signal)
      .then((data) => {
        setAppointments(data);
        setIsLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setIsLoading(false);
        showNotice("Couldn't load appointments. Refresh the page to try again.");
      });
    return () => controller.abort();
  }, [weekKey]);

  // ---- Load the price list once (for the details sheet) ----
  useEffect(() => {
    const controller = new AbortController();
    listServices(controller.signal)
      .then(setServices)
      .catch(() => { });
    return () => controller.abort();
  }, []);

  function errorMessage(error: unknown, fallback: string) {
    return error instanceof ApiError ? error.message : fallback;
  }

  function changeWeek(offset: number) {
    if (offset === weekOffset) return;
    setWeekOffset(offset);
    setIsLoading(true);
  }

  // ---- Pointer position -> day of the week and minutes after midnight ----
  function pointToSlot(clientX: number, clientY: number) {
    const rect = gridRef.current!.getBoundingClientRect();
    const dayIndex = clamp(Math.floor(((clientX - rect.left) / rect.width) * 7), 0, 6);
    const rawMinutes = FIRST_MINUTE + (clientY - rect.top) / PX_PER_MINUTE;
    return { dayIndex, rawMinutes };
  }

  /** Scrolls the grid when dragging near its top or bottom edge. */
  function edgeScroll(clientY: number) {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const rect = scroller.getBoundingClientRect();
    if (clientY < rect.top + EDGE_SCROLL_PX + 40) scroller.scrollBy(0, -12);
    else if (clientY > rect.bottom - EDGE_SCROLL_PX) scroller.scrollBy(0, 12);
  }

  // ---- Saving changes (optimistic, rolled back on failure) ----

  async function bookDog(dog: DraggedDog, start: Date) {
    const end = new Date(start.getTime() + DEFAULT_APPOINTMENT_MINUTES * 60_000);
    const tempId = `temp-${start.getTime()}-${dog.dogId}`;
    const placeholder: CalendarAppointment = {
      id: tempId,
      dogId: dog.dogId,
      dogName: dog.dogName,
      breed: "",
      clientId: dog.clientId,
      clientName: dog.clientName,
      clientPhone: "",
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      status: "BOOKED",
      cancelledByClient: false,
      totalPrice: 0,
      services: [],
      notes: [],
    };
    setAppointments((list) => [...list, placeholder]);
    try {
      const saved = await createAppointment({
        dogId: dog.dogId,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      });
      setAppointments((list) => list.map((a) => (a.id === tempId ? saved : a)));
    } catch (error) {
      setAppointments((list) => list.filter((a) => a.id !== tempId));
      showNotice(errorMessage(error, `Couldn't book ${dog.dogName}. Try again.`));
    }
  }

  async function saveTimes(id: string, start: Date, end: Date) {
    const before = appointments.find((a) => a.id === id);
    if (!before) return;
    const startTime = start.toISOString();
    const endTime = end.toISOString();
    if (before.startTime === startTime && before.endTime === endTime) return;

    setAppointments((list) => list.map((a) => (a.id === id ? { ...a, startTime, endTime } : a)));
    try {
      const saved = await updateAppointment(id, { startTime, endTime });
      setAppointments((list) => list.map((a) => (a.id === id ? saved : a)));
    } catch (error) {
      setAppointments((list) => list.map((a) => (a.id === id ? before : a)));
      showNotice(errorMessage(error, "Couldn't move that appointment. Try again."));
    }
  }

  // ---- Dropping a dog from the sidebar (HTML drag and drop) ----

  function handleDragOver(event: React.DragEvent) {
    if (!draggedDog.current || !weekStart) return;
    event.preventDefault(); // allows the drop
    event.dataTransfer.dropEffect = "copy";
    const { dayIndex, rawMinutes } = pointToSlot(event.clientX, event.clientY);
    const startMin = clamp(
      Math.floor(rawMinutes / SLOT_MINUTES) * SLOT_MINUTES,
      FIRST_MINUTE,
      DAY_MINUTES - DEFAULT_APPOINTMENT_MINUTES,
    );
    setDropPreview((current) =>
      current?.dayIndex === dayIndex && current.startMin === startMin ? current : { dayIndex, startMin },
    );
  }

  function handleDragLeave(event: React.DragEvent) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropPreview(null);
  }

  function handleDrop(event: React.DragEvent) {
    event.preventDefault();
    const dog = draggedDog.current;
    const preview = dropPreview;
    draggedDog.current = null;
    setDropPreview(null);
    if (!dog || !preview || !weekStart) return;
    bookDog(dog, slotDate(weekStart, preview.dayIndex, preview.startMin));
  }

  // ---- Moving and stretching appointments (pointer events) ----

  function startPointerDrag(event: React.PointerEvent, appointment: CalendarAppointment, mode: PointerDrag["mode"]) {
    if (event.button !== 0 || !weekStart || appointment.id.startsWith("temp-")) return;
    event.preventDefault();
    event.stopPropagation();

    const start = new Date(appointment.startTime);
    const end = new Date(appointment.endTime);
    const startMin = minutesOfDay(start);
    pointerDrag.current = {
      id: appointment.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      grabOffsetMin: pointToSlot(event.clientX, event.clientY).rawMinutes - startMin,
      durationMin: differenceInMinutes(end, start),
      dayIndex: differenceInCalendarDays(start, weekStart),
      startMin,
    };

    // Listen on the window: the block moves to another day column (a new DOM
    // element) while dragging, so pointer capture on it would be lost.
    const onMove = (e: PointerEvent) => handlePointerMove(e, weekStart);
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      finishPointerDrag();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function handlePointerMove(event: PointerEvent, week: Date) {
    const drag = pointerDrag.current;
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_THRESHOLD_PX) return;
      drag.moved = true;
    }
    edgeScroll(event.clientY);

    const { dayIndex, rawMinutes } = pointToSlot(event.clientX, event.clientY);
    let next: DragTimes;
    if (drag.mode === "move") {
      const startMin = clamp(snapMinutes(rawMinutes - drag.grabOffsetMin), FIRST_MINUTE, DAY_MINUTES - drag.durationMin);
      next = {
        id: drag.id,
        start: slotDate(week, dayIndex, startMin),
        end: slotDate(week, dayIndex, startMin + drag.durationMin),
      };
    } else {
      const endMin = clamp(snapMinutes(rawMinutes), drag.startMin + SLOT_MINUTES, DAY_MINUTES);
      next = {
        id: drag.id,
        start: slotDate(week, drag.dayIndex, drag.startMin),
        end: slotDate(week, drag.dayIndex, endMin),
      };
    }
    dragTimesRef.current = next;
    setDragTimes(next);
  }

  function finishPointerDrag() {
    const drag = pointerDrag.current;
    const times = dragTimesRef.current;
    pointerDrag.current = null;
    dragTimesRef.current = null;
    setDragTimes(null);
    if (!drag) return;

    if (!drag.moved) {
      if (drag.mode === "move") setSelectedId(drag.id); // a click opens the details
      return;
    }
    if (times) saveTimes(times.id, times.start, times.end);
  }

  // ---- Waiting for the browser clock (see useNow) ----
  if (!now || !weekStart) {
    return <p className="p-6 text-muted-foreground">Loading calendar...</p>;
  }

  // ---- Values for drawing ----
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = days[6];
  const title = isSameMonth(weekStart, weekEnd)
    ? format(weekStart, "MMMM yyyy")
    : `${format(weekStart, "MMM")} – ${format(weekEnd, "MMM yyyy")}`;

  // Each appointment drawn in its day column (using drag times while dragging).
  const columns: { appointment: CalendarAppointment; startMin: number; endMin: number }[][] = days.map(() => []);
  for (const appointment of appointments) {
    const override = dragTimes?.id === appointment.id ? dragTimes : null;
    const start = override?.start ?? new Date(appointment.startTime);
    const end = override?.end ?? new Date(appointment.endTime);
    const dayIndex = differenceInCalendarDays(start, weekStart);
    if (dayIndex < 0 || dayIndex > 6) continue;
    const startMin = minutesOfDay(start);
    const endMin = Math.min(DAY_MINUTES, startMin + differenceInMinutes(end, start));
    columns[dayIndex].push({ appointment, startMin, endMin });
  }
  const bookedThisWeek = appointments.filter(
    (a) => a.status !== "CANCELLED" && differenceInCalendarDays(new Date(a.startTime), weekStart) >= 0 &&
      differenceInCalendarDays(new Date(a.startTime), weekStart) < 7,
  ).length;

  const selected = appointments.find((a) => a.id === selectedId) ?? null;
  const nowMin = minutesOfDay(now);
  const isDragging = dragTimes !== null;

  return (
    <div className="flex h-full min-h-0">
      {/* ================= Calendar ================= */}
      <div className="flex min-w-0 flex-1 flex-col bg-card">
        {/* ---- Toolbar ---- */}
        <div className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b bg-linear-to-r from-sky-50 via-background to-violet-50 px-4 py-2 pl-14 md:pl-4">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <CalendarClock className="size-5" />
            </div>
            <div>
              <WeekPicker
                title={title}
                weekStart={weekStart}
                today={now}
                onPick={(day) => changeWeek(differenceInCalendarWeeks(day, now))}
              />
              <p className="text-xs text-muted-foreground">
                {isLoading
                  ? "Loading..."
                  : bookedThisWeek === 0
                    ? "No appointments this week"
                    : `${bookedThisWeek} appointment${bookedThisWeek === 1 ? "" : "s"} this week`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-lg" aria-label="Previous week" onClick={() => changeWeek(weekOffset - 1)}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="lg" onClick={() => changeWeek(0)} disabled={weekOffset === 0}>
              Today
            </Button>
            <Button variant="outline" size="icon-lg" aria-label="Next week" onClick={() => changeWeek(weekOffset + 1)}>
              <ChevronRight />
            </Button>
          </div>
        </div>

        {/* ---- Error message ---- */}
        {notice && (
          <div
            role="alert"
            className="flex shrink-0 items-center justify-between gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive"
          >
            {notice}
            <Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={() => setNotice(null)}>
              <X />
            </Button>
          </div>
        )}

        {/* ---- Scrolling grid ---- */}
        <div
          ref={scrollerRef}
          className={cn("min-h-0 flex-1 overflow-y-auto", isDragging && "cursor-grabbing select-none")}
        >
          {/* Day headings (stay on top while scrolling) */}
          <div className="sticky top-0 z-20 flex border-b bg-card">
            <div className="flex w-14 shrink-0 items-end justify-center pb-1 text-[10px] font-medium text-muted-foreground">
              {timeZoneLabel(now)}
            </div>
            <div className="grid flex-1 grid-cols-7">
              {days.map((day) => {
                const today = isSameDay(day, now);
                return (
                  <div key={day.getTime()} className="flex flex-col items-center gap-0.5 py-2">
                    <span
                      className={cn(
                        "text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                        today && "text-primary",
                      )}
                    >
                      {format(day, "EEE")}
                    </span>
                    <span
                      className={cn(
                        "flex size-10 items-center justify-center rounded-full text-xl",
                        today && "bg-primary font-semibold text-primary-foreground",
                      )}
                    >
                      {day.getDate()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Hour labels + day columns */}
          <div className="flex">
            <div className="relative w-14 shrink-0" style={{ height: GRID_HEIGHT_PX }} aria-hidden>
              {/* 7 AM to 11 PM; 6 AM is the top edge */}
              {Array.from({ length: 23 - FIRST_HOUR }, (_, i) => FIRST_HOUR + 1 + i).map((hour) => (
                <span
                  key={hour}
                  className="absolute right-2 -translate-y-1/2 text-[10px] whitespace-nowrap text-muted-foreground"
                  style={{ top: minuteToPx(hour * 60) }}
                >
                  {hourLabel(hour)}
                </span>
              ))}
            </div>

            <div
              ref={gridRef}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className="relative grid flex-1 grid-cols-7"
              style={{
                height: GRID_HEIGHT_PX,
                // One line per hour
                backgroundImage: "linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
                backgroundSize: `100% ${HOUR_PX}px`,
              }}
            >
              {columns.map((items, dayIndex) => {
                const lanes = layoutLanes(
                  items.map(({ appointment, startMin, endMin }) => ({ id: appointment.id, start: startMin, end: endMin })),
                );
                const today = isSameDay(days[dayIndex], now);

                return (
                  <div key={dayIndex} className="relative border-l">
                    {/* Where a dropped dog will land */}
                    {dropPreview?.dayIndex === dayIndex && (
                      <div
                        className="pointer-events-none absolute inset-x-1 z-10 rounded-md border-2 border-dashed border-primary bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
                        style={{
                          top: minuteToPx(dropPreview.startMin),
                          height: DEFAULT_APPOINTMENT_MINUTES * PX_PER_MINUTE,
                        }}
                      >
                        {format(slotDate(weekStart, dayIndex, dropPreview.startMin), "h:mm a")}
                      </div>
                    )}

                    {items.map(({ appointment, startMin, endMin }) => {
                      const place = lanes.get(appointment.id)!;
                      // Anything before 6 AM (booked elsewhere) is drawn from the top edge.
                      const shownStartMin = Math.max(startMin, FIRST_MINUTE);
                      const height = Math.max((endMin - shownStartMin) * PX_PER_MINUTE, 18);
                      const short = endMin - startMin <= 30;
                      const isTemp = appointment.id.startsWith("temp-");
                      const isActive = dragTimes?.id === appointment.id;
                      const start = slotDate(weekStart, dayIndex, startMin);
                      const end = slotDate(weekStart, dayIndex, endMin);
                      const timeText = `${format(start, "h:mm")} – ${format(end, "h:mm a")}`;

                      return (
                        <div
                          key={appointment.id}
                          role="button"
                          tabIndex={0}
                          aria-label={`${appointment.dogName}, ${appointment.clientName}, ${format(start, "EEEE h:mm a")} to ${format(end, "h:mm a")}${appointment.status === "CANCELLED" && appointment.cancelledByClient ? ", cancelled by client" : ""}`}
                          onPointerDown={(e) => startPointerDrag(e, appointment, "move")}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedId(appointment.id);
                            }
                          }}
                          className={cn(
                            "group absolute touch-none overflow-hidden rounded-md border-l-4 px-1.5 py-0.5 text-xs leading-tight shadow-sm outline-none select-none focus-visible:ring-2 focus-visible:ring-ring",
                            STATUS_STYLES[appointment.status],
                            isTemp ? "cursor-progress opacity-60" : "cursor-grab",
                            isActive && "z-20 cursor-grabbing opacity-90 shadow-lg ring-2 ring-primary/40",
                          )}
                          style={{
                            top: minuteToPx(shownStartMin),
                            height,
                            left: `calc(${(place.lane / place.lanes) * 100}% + 2px)`,
                            width: `calc(${100 / place.lanes}% - 4px)`,
                          }}
                        >
                          {short ? (
                            <p className="truncate">
                              <span className="font-semibold">{appointment.dogName}</span>, {format(start, "h:mm a")}
                            </p>
                          ) : (
                            <>
                              <p className="flex items-center gap-1 truncate font-semibold">
                                {appointment.dogName}
                                {appointment.notes.length > 0 && (
                                  <StickyNote className="size-3 shrink-0" aria-label="Has notes" />
                                )}
                              </p>
                              {/* Right under the dog's name so it shows even on a short block.
                                  Cancelled blocks are crossed out; inline-block keeps this
                                  line readable (a parent's line-through doesn't reach it). */}
                              {appointment.status === "CANCELLED" && appointment.cancelledByClient && (
                                // Shorter than "Cancelled by client" to fit the narrow column;
                                // max-w-full + truncate add "..." if it still doesn't fit.
                                <p className="truncate">
                                  <span className="inline-block max-w-full truncate align-top font-medium">
                                    Client cancelled
                                  </span>
                                </p>
                              )}
                              <p className="truncate opacity-80">{timeText}</p>
                              <p className="truncate opacity-80">{appointment.clientName}</p>
                              {appointment.services.length > 0 && (
                                <p className="truncate opacity-80">{appointment.services.map((s) => s.name).join(", ")}</p>
                              )}
                            </>
                          )}

                          {/* Stretch handle: drag the bottom edge to change the end time */}
                          {!isTemp && (
                            <div
                              aria-hidden
                              onPointerDown={(e) => startPointerDrag(e, appointment, "resize")}
                              className="absolute inset-x-0 bottom-0 flex h-2 cursor-ns-resize items-end justify-center"
                            >
                              <span className="mb-0.5 h-0.5 w-6 rounded-full bg-current opacity-0 transition-opacity group-hover:opacity-40" />
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/* Current time */}
                    {today && nowMin >= FIRST_MINUTE && (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-30 border-t-2 border-red-600"
                        style={{ top: minuteToPx(nowMin) }}
                      >
                        <span className="absolute -top-1.75 -left-1.5 size-3 rounded-full bg-red-600" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ================= Clients sidebar ================= */}
      <ClientPanel
        onDogDragStart={(dog) => {
          draggedDog.current = dog;
        }}
        onDogDragEnd={() => {
          draggedDog.current = null;
          setDropPreview(null);
        }}
      />

      {/* ================= Details ================= */}
      <AppointmentDetailSheet
        appointment={selected}
        services={services}
        onClose={() => setSelectedId(null)}
        onSaved={(saved) => setAppointments((list) => list.map((a) => (a.id === saved.id ? saved : a)))}
        onDeleted={(id) => {
          setSelectedId(null);
          setAppointments((list) => list.filter((a) => a.id !== id));
        }}
      />
    </div>
  );
}
