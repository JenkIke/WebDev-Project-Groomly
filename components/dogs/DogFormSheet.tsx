/*
 * File: components/dogs/DogFormSheet.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Slide-out form used to add a dog to a client or edit an
 * existing dog (Dog profiles service). Inputs are the open state, the owner's
 * name for the heading, an optional existing dog (edit mode) and an async
 * onSave callback that sends the data to the API. The form keeps each field
 * in React state, converts the weight text to a number, and checks
 * everything with the same Zod schema the server uses. If the server rejects
 * the data, its messages appear under the matching fields and the sheet
 * stays open. Output is a successful save, after which the sheet closes.
 */
"use client";

import { useState } from "react";
import { z } from "zod";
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
import { Field, FormError, firstFieldErrors, textareaClassName } from "@/components/clients/FormField";
import { ApiError } from "@/lib/api-client";
import { dogInputSchema } from "@/lib/validation";
import type { Dog, DogInput } from "@/lib/clients";

// ---------------------------------------------------------------------------
// Form values (weight is kept as text while typing, converted on save)
// ---------------------------------------------------------------------------

type DogFormValues = Omit<DogInput, "weightKg"> & { weightKg: string };

const EMPTY_FORM: DogFormValues = {
  name: "",
  breed: "",
  birthDate: "",
  weightKg: "",
  coatType: "",
  temperament: "",
  allergies: "",
  vaccinationExpiry: "",
  preferredCut: "",
};

function toFormValues(dog?: Dog): DogFormValues {
  if (!dog) return EMPTY_FORM;
  const { name, breed, birthDate, weightKg, coatType, temperament, allergies, vaccinationExpiry, preferredCut } = dog;
  return {
    name,
    breed,
    birthDate,
    weightKg: weightKg === null ? "" : String(weightKg),
    coatType,
    temperament,
    allergies,
    vaccinationExpiry,
    preferredCut,
  };
}

/** Converts the form's text values into the shape the API expects. */
function toDogInput(values: DogFormValues): Record<string, unknown> {
  const weightText = values.weightKg.trim();
  return { ...values, weightKg: weightText === "" ? null : Number(weightText) };
}

// ---------------------------------------------------------------------------
// Sheet (handles opening, closing and resetting)
// ---------------------------------------------------------------------------

type DogFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ownerName: string;
  dog?: Dog; // when provided, the form edits this dog
  onSave: (values: DogInput) => Promise<void>;
};

export function DogFormSheet({ open, onOpenChange, ownerName, dog, onSave }: DogFormSheetProps) {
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
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{dog ? `Edit ${dog.name}` : "Add dog"}</SheetTitle>
          <SheetDescription>
            {dog ? `Update ${dog.name}'s profile.` : `Add a dog for ${ownerName}. Only name and breed are required.`}
          </SheetDescription>
        </SheetHeader>
        <DogForm
          key={`${dog?.id ?? "new"}-${formResetCount}`}
          initialValues={toFormValues(dog)}
          submitLabel={dog ? "Save changes" : "Add dog"}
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

type DogFormProps = {
  initialValues: DogFormValues;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (values: DogInput) => Promise<void>;
};

function DogForm({ initialValues, submitLabel, onCancel, onSubmit }: DogFormProps) {
  const [values, setValues] = useState<DogFormValues>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Updates one field and clears its error once the user starts fixing it.
  function setField(field: keyof DogFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    // 1. Check in the browser with the same rules the API uses.
    const result = dogInputSchema.safeParse(toDogInput(values));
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

  /** A single-line text input bound to one field. */
  function textInput(field: keyof DogFormValues, extra: React.ComponentProps<typeof Input> = {}) {
    return (
      <Input
        id={field}
        value={values[field]}
        onChange={(e) => setField(field, e.target.value)}
        aria-invalid={Boolean(errors[field])}
        {...extra}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col gap-4">
      <FormError message={formError} />

      {/* ---- Basics ---- */}
      <div className="grid gap-4 px-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="name" error={errors.name} required>
          {textInput("name", { autoComplete: "off" })}
        </Field>

        <Field label="Breed" htmlFor="breed" error={errors.breed} required>
          {textInput("breed", { placeholder: "e.g. Shih Tzu" })}
        </Field>

        <Field label="Birth date" htmlFor="birthDate" error={errors.birthDate}>
          {textInput("birthDate", { type: "date" })}
        </Field>

        <Field label="Weight (kg)" htmlFor="weightKg" error={errors.weightKg}>
          {textInput("weightKg", { type: "number", inputMode: "decimal", min: 0, step: 0.1 })}
        </Field>

        <Field label="Coat type" htmlFor="coatType" error={errors.coatType}>
          {textInput("coatType", { placeholder: "e.g. Double coat" })}
        </Field>

        <Field label="Vaccination expiry" htmlFor="vaccinationExpiry" error={errors.vaccinationExpiry}>
          {textInput("vaccinationExpiry", { type: "date" })}
        </Field>

        {/* ---- Grooming and handling ---- */}
        <Field label="Preferred cut" htmlFor="preferredCut" error={errors.preferredCut} className="sm:col-span-2">
          {textInput("preferredCut", { placeholder: "e.g. Teddy trim, #4 blade on body" })}
        </Field>

        <Field
          label="Temperament / handling warnings"
          htmlFor="temperament"
          error={errors.temperament}
          className="sm:col-span-2"
        >
          <textarea
            id="temperament"
            rows={2}
            value={values.temperament}
            onChange={(e) => setField("temperament", e.target.value)}
            aria-invalid={Boolean(errors.temperament)}
            placeholder="e.g. Nips during nail trims, use muzzle"
            className={textareaClassName}
          />
        </Field>

        <Field label="Allergies" htmlFor="allergies" error={errors.allergies} className="sm:col-span-2">
          <textarea
            id="allergies"
            rows={2}
            value={values.allergies}
            onChange={(e) => setField("allergies", e.target.value)}
            aria-invalid={Boolean(errors.allergies)}
            placeholder="e.g. Oatmeal shampoo"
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
