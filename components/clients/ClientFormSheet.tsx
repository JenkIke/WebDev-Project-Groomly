/*
 * File: components/clients/ClientFormSheet.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Slide-out form used to add a new client or edit an existing
 * one. Inputs are the open state, an optional existing client (edit mode) and
 * an async onSave callback from the parent page that sends the data to the
 * API. The form keeps each field in React state and checks it with the same
 * Zod schema the server uses before sending anything. While saving, the
 * buttons are disabled; if the server rejects the data, its messages are
 * shown under the matching fields or at the top of the form and the sheet
 * stays open. Output is a successful save, after which the sheet closes.
 */
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Field, FormError, firstFieldErrors, selectClassName, textareaClassName } from "@/components/clients/FormField";
import { PhoneInput } from "@/components/PhoneInput";
import { ApiError } from "@/lib/api-client";
import { clientInputSchema } from "@/lib/validation";
import { z } from "zod";
import {
  PREFERRED_CONTACT_LABELS,
  PREFERRED_CONTACT_OPTIONS,
  DEFAULT_COUNTRY_CODE,
  formatPhoneInput,
  type Client,
  type ClientInput,
  type PreferredContact,
} from "@/lib/clients";

// ---------------------------------------------------------------------------
// Form helpers
// ---------------------------------------------------------------------------

const EMPTY_FORM: ClientInput = {
  firstName: "",
  lastName: "",
  phone: "",
  phoneCountryCode: DEFAULT_COUNTRY_CODE, // +1 (Canada/US) unless changed
  email: "",
  address: "",
  preferredContact: "PHONE",
  notes: "",
};

/** Copies the editable fields from a client, or returns a blank form. */
function toFormValues(client?: Client): ClientInput {
  if (!client) return EMPTY_FORM;
  const { firstName, lastName, phone, phoneCountryCode, email, address, preferredContact, notes } = client;
  // Saved as "4035550100", shown in the box as "403-555-0100"
  return { firstName, lastName, phone: formatPhoneInput(phone), phoneCountryCode, email, address, preferredContact, notes };
}

// ---------------------------------------------------------------------------
// Sheet (handles opening, closing and resetting)
// ---------------------------------------------------------------------------

type ClientFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: Client; // when provided, the form edits this client
  onSave: (values: ClientInput) => Promise<void>;
};

export function ClientFormSheet({ open, onOpenChange, client, onSave }: ClientFormSheetProps) {
  // Bumped after the sheet finishes closing, so the next open starts with fresh values.
  const [formResetCount, setFormResetCount] = useState(0);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) setFormResetCount((count) => count + 1);
      }}
    >
      {/* The data-[side=right] prefix is needed to override the Sheet's own width rules. */}
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{client ? "Edit client" : "Add client"}</SheetTitle>
          <SheetDescription>
            {client
              ? "Update this client's contact details."
              : "Enter the owner's contact details. You can add their dogs afterwards."}
          </SheetDescription>
        </SheetHeader>
        {/* The key re-mounts the form after each close, resetting its fields and errors. */}
        <ClientForm
          key={`${client?.id ?? "new"}-${formResetCount}`}
          initialValues={toFormValues(client)}
          submitLabel={client ? "Save changes" : "Add client"}
          onCancel={() => onOpenChange(false)}
          onSubmit={async (values) => {
            await onSave(values);
            onOpenChange(false);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------

type ClientFormProps = {
  initialValues: ClientInput;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (values: ClientInput) => Promise<void>;
};

function ClientForm({ initialValues, submitLabel, onCancel, onSubmit }: ClientFormProps) {
  const [values, setValues] = useState<ClientInput>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Updates one field and clears its error once the user starts fixing it.
  function setField<K extends keyof ClientInput>(field: K, value: ClientInput[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    // 1. Check in the browser with the same rules the API uses.
    const result = clientInputSchema.safeParse(values);
    if (!result.success) {
      setErrors(firstFieldErrors(z.flattenError(result.error).fieldErrors));
      return;
    }

    // 2. Send to the API; show its messages if it still rejects the data.
    setIsSaving(true);
    try {
      await onSubmit(result.data);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(firstFieldErrors(error.fieldErrors));
        setFormError(error.message);
      } else {
        setFormError("Could not reach the server. Check your connection and try again.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col gap-4">
      <FormError message={formError} />

      {/* ---- Fields ---- */}
      <div className="grid gap-4 px-4 sm:grid-cols-2">
        <Field label="First name" htmlFor="firstName" error={errors.firstName} required>
          <Input
            id="firstName"
            value={values.firstName}
            onChange={(e) => setField("firstName", e.target.value)}
            aria-invalid={Boolean(errors.firstName)}
            autoComplete="given-name"
          />
        </Field>

        <Field label="Last name" htmlFor="lastName" error={errors.lastName} required>
          <Input
            id="lastName"
            value={values.lastName}
            onChange={(e) => setField("lastName", e.target.value)}
            aria-invalid={Boolean(errors.lastName)}
            autoComplete="family-name"
          />
        </Field>

        {/* Country code box + 10-digit number with the dashes added as you type */}
        <Field label="Phone" htmlFor="phone" error={errors.phone || errors.phoneCountryCode} required>
          <PhoneInput
            id="phone"
            countryCode={values.phoneCountryCode}
            phone={values.phone}
            onCountryCodeChange={(value) => setField("phoneCountryCode", value)}
            onPhoneChange={(value) => setField("phone", value)}
            invalid={Boolean(errors.phone || errors.phoneCountryCode)}
          />
        </Field>

        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            value={values.email}
            onChange={(e) => setField("email", e.target.value)}
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
          />
        </Field>

        <Field label="Address" htmlFor="address" error={errors.address} className="sm:col-span-2">
          <Input
            id="address"
            value={values.address}
            onChange={(e) => setField("address", e.target.value)}
            aria-invalid={Boolean(errors.address)}
            autoComplete="street-address"
          />
        </Field>

        <Field label="Preferred contact" htmlFor="preferredContact" className="sm:col-span-2">
          <select
            id="preferredContact"
            value={values.preferredContact}
            onChange={(e) => setField("preferredContact", e.target.value as PreferredContact)}
            className={selectClassName}
          >
            {PREFERRED_CONTACT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {PREFERRED_CONTACT_LABELS[option]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Notes" htmlFor="notes" error={errors.notes} className="sm:col-span-2">
          <textarea
            id="notes"
            rows={4}
            value={values.notes}
            onChange={(e) => setField("notes", e.target.value)}
            aria-invalid={Boolean(errors.notes)}
            placeholder="Scheduling preferences, payment notes, anything staff should know"
            className={textareaClassName}
          />
        </Field>
      </div>

      {/* ---- Actions ---- */}
      <SheetFooter className="flex-row justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : submitLabel}
        </Button>
      </SheetFooter>
    </form>
  );
}
