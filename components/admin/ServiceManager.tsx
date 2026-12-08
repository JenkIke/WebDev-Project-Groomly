/*
 * File: components/admin/ServiceManager.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: Main view of the owner-only /admin/services page, where the
 * salon owner sets the price list that employees book from. On load it asks
 * GET /api/services?all=1 for every service, hidden ones included. The owner
 * can add a service or edit its name, price and length in a slide-out form
 * (POST or PUT /api/services), flip a switch to show or hide it on the
 * booking form (PATCH), or delete it (DELETE). Form values are checked with
 * the same Zod schema the server uses before anything is sent, and server
 * errors appear under the matching field. Output is a responsive list (a table
 * on desktop, cards on phones) that updates as soon as each save finishes.
 */
"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Field, FormError, firstFieldErrors } from "@/components/clients/FormField";
import { Switch } from "@/components/Switch";
import {
  ApiError,
  createService,
  deleteService,
  listAllServices,
  setServiceActive,
  updateService,
  type ServiceInput,
} from "@/lib/api-client";
import { serviceInputSchema } from "@/lib/validation";
import type { ServiceFormValues, ServiceRecord } from "@/lib/admin";

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------

const money = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });

/** 90 -> "1 h 30 min", 120 -> "2 h", 15 -> "15 min". */
function formatLength(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Keeps the list in A-Z order after an add or rename, like the server does. */
const byName = (a: ServiceRecord, b: ServiceRecord) => a.name.localeCompare(b.name);

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function ServiceManager() {
  const [services, setServices] = useState<ServiceRecord[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [toggleError, setToggleError] = useState<string | null>(null);
  // undefined = sheet closed, null = adding, a service = editing that one
  const [editing, setEditing] = useState<ServiceRecord | null | undefined>(undefined);

  // ---- Load the price list ----
  useEffect(() => {
    const controller = new AbortController();
    listAllServices(controller.signal)
      .then((rows) => {
        setServices(rows);
        setLoadError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [reloadCount]);

  /** Puts a saved service into the list (replacing the old copy if any). */
  function upsert(saved: ServiceRecord) {
    setServices((current) => [...(current ?? []).filter((s) => s.id !== saved.id), saved].sort(byName));
  }

  async function handleToggle(service: ServiceRecord, active: boolean) {
    setToggleError(null);
    upsert({ ...service, active }); // flip it right away; undo below if the save fails
    try {
      upsert(await setServiceActive(service.id, active));
    } catch (error) {
      upsert(service);
      setToggleError(error instanceof ApiError ? error.message : "Couldn't save that change.");
    }
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-6">
      {/* ---- Header ---- */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Services &amp; prices</h1>
          <p className="text-sm text-muted-foreground">
            Your price list. Employees can book these services, but only you can change them.
          </p>
        </div>
        <Button onClick={() => setEditing(null)} size="lg">
          <Plus /> Add service
        </Button>
      </div>

      {toggleError && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {toggleError}
        </p>
      )}

      {/* ---- List ---- */}
      {loadError ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">Couldn&apos;t load your services.</p>
          <Button variant="outline" onClick={() => setReloadCount((count) => count + 1)}>
            Try again
          </Button>
        </div>
      ) : services === null ? (
        <p className="py-10 text-center text-muted-foreground">Loading services...</p>
      ) : services.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">No services yet.</p>
          <p className="text-sm text-muted-foreground">Add your first service so it can be booked.</p>
        </div>
      ) : (
        <>
          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-lg border md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Service</th>
                  <th className="px-4 py-2.5 text-right font-medium">Price</th>
                  <th className="px-4 py-2.5 font-medium">Length</th>
                  <th className="px-4 py-2.5 font-medium">Bookable</th>
                  <th className="px-4 py-2.5"><span className="sr-only">Edit</span></th>
                </tr>
              </thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service.id} className={`border-t ${service.active ? "" : "text-muted-foreground"}`}>
                    <td className="px-4 py-3 font-medium">{service.name}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{money.format(service.basePrice)}</td>
                    <td className="px-4 py-3">{formatLength(service.durationMin)}</td>
                    <td className="px-4 py-3">
                      <Switch
                        checked={service.active}
                        onChange={(active) => handleToggle(service, active)}
                        label={`${service.name} can be booked`}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => setEditing(service)}>
                        <Pencil /> Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: cards */}
          <ul className="flex flex-col gap-2 md:hidden">
            {services.map((service) => (
              <li key={service.id} className="flex items-center gap-3 rounded-lg border p-3">
                <div className={`min-w-0 flex-1 ${service.active ? "" : "text-muted-foreground"}`}>
                  <p className="font-medium">{service.name}</p>
                  <p className="text-sm">
                    {money.format(service.basePrice)} · {formatLength(service.durationMin)}
                  </p>
                </div>
                <Switch
                  checked={service.active}
                  onChange={(active) => handleToggle(service, active)}
                  label={`${service.name} can be booked`}
                />
                <Button variant="outline" size="sm" onClick={() => setEditing(service)} aria-label={`Edit ${service.name}`}>
                  <Pencil />
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Turn a service off to hide it from new bookings. Price changes only affect new bookings.
          </p>
        </>
      )}

      <ServiceFormSheet
        service={editing}
        onClose={() => setEditing(undefined)}
        onSaved={upsert}
        onDeleted={(id) => setServices((current) => (current ?? []).filter((s) => s.id !== id))}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Add / edit sheet
// ---------------------------------------------------------------------------

type SheetProps = {
  service: ServiceRecord | null | undefined; // undefined = closed, null = add
  onClose: () => void;
  onSaved: (service: ServiceRecord) => void;
  onDeleted: (id: string) => void;
};

function ServiceFormSheet({ service, onClose, onSaved, onDeleted }: SheetProps) {
  const open = service !== undefined;
  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{service ? "Edit service" : "Add service"}</SheetTitle>
          <SheetDescription>
            {service ? "New prices apply to new bookings only." : "Add a service your employees can book."}
          </SheetDescription>
        </SheetHeader>
        {/* The key starts a fresh form for each service opened. */}
        {open && (
          <ServiceForm
            key={service?.id ?? "new"}
            service={service ?? undefined}
            onCancel={onClose}
            onSaved={(saved) => {
              onSaved(saved);
              onClose();
            }}
            onDeleted={(id) => {
              onDeleted(id);
              onClose();
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

type FormProps = {
  service?: ServiceRecord;
  onCancel: () => void;
  onSaved: (service: ServiceRecord) => void;
  onDeleted: (id: string) => void;
};

function ServiceForm({ service, onCancel, onSaved, onDeleted }: FormProps) {
  const [values, setValues] = useState<ServiceFormValues>(
    service
      ? { name: service.name, basePrice: service.basePrice.toFixed(2), durationMin: String(service.durationMin), active: service.active }
      : { name: "", basePrice: "", durationMin: "60", active: true },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  function setField<K extends keyof ServiceFormValues>(field: K, value: ServiceFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    // Text boxes -> numbers. An empty box becomes NaN so Zod says "Enter a price."
    const toNumber = (text: string) => (text.trim() === "" ? NaN : Number(text));
    const result = serviceInputSchema.safeParse({
      name: values.name,
      basePrice: toNumber(values.basePrice),
      durationMin: toNumber(values.durationMin),
      active: values.active,
    });
    if (!result.success) {
      setErrors(firstFieldErrors(z.flattenError(result.error).fieldErrors));
      return;
    }

    setIsSaving(true);
    try {
      const input: ServiceInput = result.data;
      onSaved(service ? await updateService(service.id, input) : await createService(input));
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(firstFieldErrors(error.fieldErrors));
        setFormError(error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!service) return;
    setIsSaving(true);
    setFormError(null);
    try {
      await deleteService(service.id);
      onDeleted(service.id);
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : "Something went wrong. Please try again.");
      setConfirmDelete(false);
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col gap-4">
      <FormError message={formError} />

      <div className="flex flex-col gap-4 px-4">
        <Field label="Name" htmlFor="service-name" error={errors.name} required>
          <Input
            id="service-name"
            value={values.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="e.g. Full groom"
            aria-invalid={Boolean(errors.name)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price ($)" htmlFor="service-price" error={errors.basePrice} required>
            <Input
              id="service-price"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={values.basePrice}
              onChange={(e) => setField("basePrice", e.target.value)}
              placeholder="85.00"
              aria-invalid={Boolean(errors.basePrice)}
            />
          </Field>
          <Field label="Length (minutes)" htmlFor="service-length" error={errors.durationMin} required>
            <Input
              id="service-length"
              type="number"
              inputMode="numeric"
              min="5"
              step="5"
              value={values.durationMin}
              onChange={(e) => setField("durationMin", e.target.value)}
              aria-invalid={Boolean(errors.durationMin)}
            />
          </Field>
        </div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="service-active" className="text-sm font-medium">
            Can be booked
            <span className="block text-xs font-normal text-muted-foreground">Off hides it from new bookings.</span>
          </label>
          <Switch id="service-active" checked={values.active} onChange={(active) => setField("active", active)} />
        </div>
      </div>

      <SheetFooter className="mt-auto">
        {confirmDelete ? (
          <div role="alert" className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <p>Delete {service?.name}? This can&apos;t be undone.</p>
            <div className="flex gap-2">
              <Button type="button" variant="destructive" onClick={handleDelete} disabled={isSaving}>
                Delete
              </Button>
              <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)} disabled={isSaving}>
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : service ? "Save changes" : "Add service"}
            </Button>
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSaving}>
              Cancel
            </Button>
            {service && (
              <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)} disabled={isSaving}>
                Delete service
              </Button>
            )}
          </>
        )}
      </SheetFooter>
    </form>
  );
}
