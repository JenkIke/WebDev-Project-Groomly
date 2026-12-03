/*
 * File: components/clients/ClientFormSheet.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-11-29
 * Description: Slide-out form used to add a new client or edit an existing
 * one. Inputs are the open state, an optional existing client (edit mode) and
 * an onSave callback supplied by the parent page. The form keeps each field in
 * React state, validates required fields and the email and phone formats when
 * the user submits, and shows an error under any field that fails. Output is a
 * clean ClientInput object passed to onSave; the sheet then closes. The same
 * validation rules will later be repeated server-side with Zod in /api/clients.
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
import {
  PREFERRED_CONTACT_LABELS,
  PREFERRED_CONTACT_OPTIONS,
  isValidPhone,
  type Client,
  type ClientInput,
  type PreferredContact,
} from "@/lib/clients";

// ---------------------------------------------------------------------------
// Form helpers
// ---------------------------------------------------------------------------

type FormErrors = Partial<Record<keyof ClientInput, string>>;

const EMPTY_FORM: ClientInput = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  address: "",
  preferredContact: "PHONE",
  notes: "",
};

/** Copies the editable fields from a client, or returns a blank form. */
function toFormValues(client?: Client): ClientInput {
  if (!client) return EMPTY_FORM;
  const { firstName, lastName, phone, email, address, preferredContact, notes } = client;
  return { firstName, lastName, phone, email, address, preferredContact, notes };
}

/** Checks the form and returns a message for each invalid field. */
function validate(values: ClientInput): FormErrors {
  const errors: FormErrors = {};
  if (values.firstName.trim() === "") errors.firstName = "First name is required.";
  if (values.lastName.trim() === "") errors.lastName = "Last name is required.";

  if (values.phone.trim() === "") errors.phone = "Phone number is required.";
  else if (!isValidPhone(values.phone)) errors.phone = "Enter a 10-digit phone number, e.g. 403-555-0100.";

  if (values.email.trim() !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (values.preferredContact === "EMAIL" && values.email.trim() === "") {
    errors.email = "Email is required when email is the preferred contact.";
  }
  return errors;
}

/** Trims whitespace from every text field before saving. */
function cleanValues(values: ClientInput): ClientInput {
  return {
    ...values,
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    phone: values.phone.trim(),
    email: values.email.trim(),
    address: values.address.trim(),
    notes: values.notes.trim(),
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

type ClientFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: Client; // when provided, the form edits this client
  onSave: (values: ClientInput) => void;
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
          onSubmit={(values) => {
            onSave(values);
            onOpenChange(false);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}

type ClientFormProps = {
  initialValues: ClientInput;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (values: ClientInput) => void;
};

function ClientForm({ initialValues, submitLabel, onCancel, onSubmit }: ClientFormProps) {
  const [values, setValues] = useState<ClientInput>(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});

  // Updates one field and clears its error once the user starts fixing it.
  function setField<K extends keyof ClientInput>(field: K, value: ClientInput[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const foundErrors = validate(values);
    setErrors(foundErrors);
    if (Object.keys(foundErrors).length === 0) {
      onSubmit(cleanValues(values));
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col">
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

        <Field label="Phone" htmlFor="phone" error={errors.phone} required>
          <Input
            id="phone"
            type="tel"
            placeholder="403-555-0100"
            value={values.phone}
            onChange={(e) => setField("phone", e.target.value)}
            aria-invalid={Boolean(errors.phone)}
            autoComplete="tel"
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

        <Field label="Address" htmlFor="address" className="sm:col-span-2">
          <Input
            id="address"
            value={values.address}
            onChange={(e) => setField("address", e.target.value)}
            autoComplete="street-address"
          />
        </Field>

        <Field label="Preferred contact" htmlFor="preferredContact" className="sm:col-span-2">
          <select
            id="preferredContact"
            value={values.preferredContact}
            onChange={(e) => setField("preferredContact", e.target.value as PreferredContact)}
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
          >
            {PREFERRED_CONTACT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {PREFERRED_CONTACT_LABELS[option]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Notes" htmlFor="notes" className="sm:col-span-2">
          <textarea
            id="notes"
            rows={4}
            value={values.notes}
            onChange={(e) => setField("notes", e.target.value)}
            placeholder="Scheduling preferences, payment notes, anything staff should know"
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
          />
        </Field>
      </div>

      {/* ---- Actions ---- */}
      <SheetFooter className="flex-row justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">{submitLabel}</Button>
      </SheetFooter>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Small labelled-field wrapper
// ---------------------------------------------------------------------------

type FieldProps = {
  label: string;
  htmlFor: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
};

function Field({ label, htmlFor, error, required, className, children }: FieldProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
