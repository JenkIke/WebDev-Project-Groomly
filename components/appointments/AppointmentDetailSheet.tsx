/*
 * File: components/appointments/AppointmentDetailSheet.tsx
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: Slide-out panel that opens when an appointment on the
 * calendar is clicked. Shows the dog, owner and time, and lets staff pick
 * the services (the price is the sum of their prices), change the status,
 * write visit notes (e.g. "found lice"), or delete the appointment. Saves through PATCH or DELETE
 * /api/appointments/[id] and reports the result back to the calendar.
 */
"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Clock, PawPrint, Trash2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Field, FormError, selectClassName } from "@/components/clients/FormField";
import { VisitNotes } from "@/components/appointments/VisitNotes";
import { ApiError, deleteAppointment, updateAppointment } from "@/lib/api-client";
import {
  APPOINTMENT_STATUSES,
  appointmentStatusLabel,
  type AppointmentStatus,
  type CalendarAppointment,
  type ServiceOption,
} from "@/lib/booking";

const money = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });

/**
 * End time for an appointment that starts at `start` and lasts `minutes`,
 * cut off at midnight so it stays on the same day of the calendar.
 */
function endForServices(start: Date, minutes: number): Date {
  const midnight = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  const end = new Date(start.getTime() + minutes * 60_000);
  return end > midnight ? midnight : end;
}

type AppointmentDetailSheetProps = {
  appointment: CalendarAppointment | null;
  services: ServiceOption[];
  onClose: () => void;
  onSaved: (appointment: CalendarAppointment) => void;
  onDeleted: (id: string) => void;
};

export function AppointmentDetailSheet({ appointment, services, onClose, onSaved, onDeleted }: AppointmentDetailSheetProps) {
  // Keep showing the last appointment while the sheet slides closed.
  const [shown, setShown] = useState<CalendarAppointment | null>(appointment);
  if (appointment && appointment !== shown) setShown(appointment);

  return (
    <Sheet open={appointment !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        {shown && (
          <DetailForm
            // A new form (fresh values) for each appointment and after each save.
            key={`${shown.id}-${shown.status}-${shown.services.map((s) => s.id).join()}`}
            appointment={shown}
            services={services}
            onClose={onClose}
            onSaved={onSaved}
            onDeleted={onDeleted}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function DetailForm({
  appointment,
  services,
  onClose,
  onSaved,
  onDeleted,
}: Omit<AppointmentDetailSheetProps, "appointment"> & { appointment: CalendarAppointment }) {
  const [status, setStatus] = useState<AppointmentStatus>(appointment.status);
  const [serviceIds, setServiceIds] = useState<string[]>(appointment.services.map((s) => s.id));
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const start = new Date(appointment.startTime);
  const end = new Date(appointment.endTime);
  const total = services.filter((s) => serviceIds.includes(s.id)).reduce((sum, s) => sum + s.basePrice, 0);
  const suggestedMinutes = services.filter((s) => serviceIds.includes(s.id)).reduce((sum, s) => sum + s.durationMin, 0);

  // When the picked services change, the appointment is resized to their total
  // time (e.g. Full groom = 120 min). Not when only the status changes, so a
  // length stretched by hand on the calendar is kept.
  const originalIds = appointment.services.map((s) => s.id);
  const servicesChanged =
    serviceIds.length !== originalIds.length || serviceIds.some((id) => !originalIds.includes(id));
  const newEnd = servicesChanged && suggestedMinutes > 0 ? endForServices(start, suggestedMinutes) : null;

  function toggleService(id: string) {
    setServiceIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  function reportError(error: unknown) {
    setFormError(error instanceof ApiError ? error.message : "Could not reach the server. Try again.");
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setBusy("saving");
    try {
      onSaved(
        await updateAppointment(appointment.id, {
          status,
          serviceIds,
          ...(newEnd ? { endTime: newEnd.toISOString() } : {}),
        }),
      );
      onClose();
    } catch (error) {
      reportError(error);
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete() {
    setFormError(null);
    setBusy("deleting");
    try {
      await deleteAppointment(appointment.id);
      onDeleted(appointment.id);
    } catch (error) {
      reportError(error);
      setBusy(null);
    }
  }

  return (
    <form onSubmit={handleSave} className="flex flex-1 flex-col gap-4">
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2">
          <PawPrint className="size-5" /> {appointment.dogName}
          {appointment.breed && <span className="font-normal text-muted-foreground">({appointment.breed})</span>}
        </SheetTitle>
        <SheetDescription className="flex flex-col gap-1">
          <span className="flex items-center gap-1.5">
            <Clock className="size-4" />
            {format(start, "EEEE, MMMM d")}, {format(start, "h:mm a")} – {format(end, "h:mm a")}
          </span>
          <span className="flex items-center gap-1.5">
            <User className="size-4" />
            <Link href={`/clients/${appointment.clientId}`} className="underline-offset-2 hover:underline">
              {appointment.clientName}
            </Link>
          </span>
        </SheetDescription>
      </SheetHeader>

      <FormError message={formError} />

      <div className="flex flex-col gap-4 px-4">
        <p className="text-xs text-muted-foreground">
          Drag the appointment on the calendar to move it, or drag its bottom edge to change how long it is.
        </p>

        {/* ---- Services ---- */}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Services</legend>
          {services.length === 0 ? (
            <p className="text-sm text-muted-foreground">No services on your price list.</p>
          ) : (
            services.map((service) => (
              <label
                key={service.id}
                className="flex cursor-pointer items-center gap-3 rounded-lg border p-2.5 text-sm transition-colors hover:bg-muted/40 has-checked:border-primary has-checked:bg-primary/5"
              >
                <input
                  type="checkbox"
                  checked={serviceIds.includes(service.id)}
                  onChange={() => toggleService(service.id)}
                  className="size-4 accent-primary"
                />
                <span className="flex-1 font-medium">{service.name}</span>
                <span className="text-muted-foreground">{service.durationMin} min</span>
                <span className="w-16 text-right">{money.format(service.basePrice)}</span>
              </label>
            ))
          )}
          <p className="flex justify-between pt-1 text-sm">
            <span className="text-muted-foreground">
              {newEnd
                ? `${suggestedMinutes} min: will end at ${format(newEnd, "h:mm a")}`
                : suggestedMinutes > 0 && `About ${suggestedMinutes} min`}
            </span>
            <span className="font-semibold">Total {money.format(total)}</span>
          </p>
        </fieldset>

        {/* ---- Status ---- */}
        {/* "Cancelled by client" (and a hint) when the client used the cancel
            link in their reminder email. Picking a different status and
            saving clears it (app/api/appointments/[id]/route.ts). */}
        <Field
          label="Status"
          htmlFor="status"
          hint={
            appointment.cancelledByClient && status === "CANCELLED"
              ? "The client cancelled this with the link in their reminder email."
              : undefined
          }
        >
          <select
            id="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
            className={selectClassName}
          >
            {APPOINTMENT_STATUSES.map((option) => (
              <option key={option} value={option}>
                {appointmentStatusLabel({ status: option, cancelledByClient: appointment.cancelledByClient })}
              </option>
            ))}
          </select>
        </Field>

        {/* ---- Notes (save straight away, separate from the Save button) ---- */}
        <div className="border-t pt-4">
          <VisitNotes
            appointmentId={appointment.id}
            notes={appointment.notes}
            onChange={(notes) => onSaved({ ...appointment, notes })}
          />
        </div>
      </div>

      {/* ---- Actions ---- */}
      <SheetFooter className="mt-auto flex-row items-center justify-between">
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <Button type="button" variant="destructive" onClick={handleDelete} disabled={busy !== null}>
              {busy === "deleting" ? "Deleting..." : "Yes, delete"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setConfirmDelete(false)} disabled={busy !== null}>
              Keep
            </Button>
          </div>
        ) : (
          <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)}>
            <Trash2 /> Delete
          </Button>
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy !== null}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy !== null}>
            {busy === "saving" ? "Saving..." : "Save"}
          </Button>
        </div>
      </SheetFooter>
    </form>
  );
}
