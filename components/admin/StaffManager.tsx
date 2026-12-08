/*
 * File: components/admin/StaffManager.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: Main view of the owner-only /admin/staff page (Account and
 * login service), where the salon owner manages employee log-ins. On load it
 * asks GET /api/users for the owner and every employee. The owner can add an
 * employee with a name, email and starting password (POST /api/users), then
 * edit their name or email, set a new password, turn the account off or on
 * (PATCH /api/users/[id]), or delete it (DELETE). Form values are checked with
 * the same Zod schemas the server uses before anything is sent. Output is a
 * responsive list (a table on desktop, cards on phones) showing each person's
 * role and whether they can log in.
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
import { ApiError, createStaff, deleteStaff, listStaff, updateStaff } from "@/lib/api-client";
import { staffCreateSchema, staffPatchSchema } from "@/lib/validation";
import type { StaffMember } from "@/lib/admin";

/** Owner first, then employees A-Z (the same order as the server). */
function sortStaff(list: StaffMember[]) {
  return [...list].sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "ADMIN" ? -1 : 1));
}

function RoleBadge({ role }: { role: StaffMember["role"] }) {
  return role === "ADMIN" ? (
    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">Owner</span>
  ) : (
    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Employee</span>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function StaffManager() {
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [toggleError, setToggleError] = useState<string | null>(null);
  // undefined = sheet closed, null = adding, a person = editing them
  const [editing, setEditing] = useState<StaffMember | null | undefined>(undefined);

  // ---- Load the owner and employees ----
  useEffect(() => {
    const controller = new AbortController();
    listStaff(controller.signal)
      .then((rows) => {
        setStaff(rows);
        setLoadError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [reloadCount]);

  /** Puts a saved account into the list (replacing the old copy if any). */
  function upsert(saved: StaffMember) {
    setStaff((current) => sortStaff([...(current ?? []).filter((s) => s.id !== saved.id), saved]));
  }

  async function handleToggle(person: StaffMember, active: boolean) {
    setToggleError(null);
    upsert({ ...person, active }); // flip it right away; undo below if the save fails
    try {
      upsert(await updateStaff(person.id, { active }));
    } catch (error) {
      upsert(person);
      setToggleError(error instanceof ApiError ? error.message : "Couldn't save that change.");
    }
  }

  /** The owner's own row has no switch or edit button: they can't lock themself out. */
  function rowActions(person: StaffMember) {
    if (person.role === "ADMIN") return <span className="text-xs text-muted-foreground">You</span>;
    return (
      <>
        <Switch checked={person.active} onChange={(active) => handleToggle(person, active)} label={`${person.name} can log in`} />
        <Button variant="outline" size="sm" onClick={() => setEditing(person)} aria-label={`Edit ${person.name}`}>
          <Pencil />
        </Button>
      </>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-6">
      {/* ---- Header ---- */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Staff accounts</h1>
          <p className="text-sm text-muted-foreground">
            Employees can use the calendar and manage clients and dogs. Only you can change prices, staff and settings.
          </p>
        </div>
        <Button onClick={() => setEditing(null)} size="lg">
          <Plus /> Add employee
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
          <p className="font-medium">Couldn&apos;t load staff accounts.</p>
          <Button variant="outline" onClick={() => setReloadCount((count) => count + 1)}>
            Try again
          </Button>
        </div>
      ) : staff === null ? (
        <p className="py-10 text-center text-muted-foreground">Loading staff...</p>
      ) : (
        <>
          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-lg border md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">Email</th>
                  <th className="px-4 py-2.5 font-medium">Role</th>
                  <th className="px-4 py-2.5 font-medium">Can log in</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((person) => (
                  <tr key={person.id} className={`border-t ${person.active ? "" : "text-muted-foreground"}`}>
                    <td className="px-4 py-3 font-medium">{person.name}</td>
                    <td className="px-4 py-3">{person.email}</td>
                    <td className="px-4 py-3"><RoleBadge role={person.role} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">{rowActions(person)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: cards */}
          <ul className="flex flex-col gap-2 md:hidden">
            {staff.map((person) => (
              <li key={person.id} className="flex items-center gap-3 rounded-lg border p-3">
                <div className={`min-w-0 flex-1 ${person.active ? "" : "text-muted-foreground"}`}>
                  <p className="flex items-center gap-2 font-medium">
                    {person.name} <RoleBadge role={person.role} />
                  </p>
                  <p className="truncate text-sm">{person.email}</p>
                </div>
                {rowActions(person)}
              </li>
            ))}
          </ul>

          {staff.length === 1 && (
            <p className="text-sm text-muted-foreground">
              No employees yet. Add one, then give them their email and starting password so they can log in.
            </p>
          )}
        </>
      )}

      <StaffFormSheet
        person={editing}
        onClose={() => setEditing(undefined)}
        onSaved={upsert}
        onDeleted={(id) => setStaff((current) => (current ?? []).filter((s) => s.id !== id))}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Add / edit sheet
// ---------------------------------------------------------------------------

type SheetProps = {
  person: StaffMember | null | undefined; // undefined = closed, null = add
  onClose: () => void;
  onSaved: (person: StaffMember) => void;
  onDeleted: (id: string) => void;
};

function StaffFormSheet({ person, onClose, onSaved, onDeleted }: SheetProps) {
  const open = person !== undefined;
  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{person ? "Edit employee" : "Add employee"}</SheetTitle>
          <SheetDescription>
            {person
              ? "Change their details, or set a new password if they forgot theirs."
              : "They log in at the normal login page with this email and password."}
          </SheetDescription>
        </SheetHeader>
        {open && (
          <StaffForm
            key={person?.id ?? "new"}
            person={person ?? undefined}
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

type FormValues = { name: string; email: string; password: string };

type FormProps = {
  person?: StaffMember;
  onCancel: () => void;
  onSaved: (person: StaffMember) => void;
  onDeleted: (id: string) => void;
};

function StaffForm({ person, onCancel, onSaved, onDeleted }: FormProps) {
  const [values, setValues] = useState<FormValues>({ name: person?.name ?? "", email: person?.email ?? "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  function setField(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  }

  /** Shows server or Zod field errors, plus the form-level message. */
  function showError(error: unknown) {
    if (error instanceof ApiError) {
      setErrors(firstFieldErrors(error.fieldErrors));
      setFormError(error.message);
    } else {
      setFormError("Something went wrong. Please try again.");
    }
  }

  /** Shows Zod's field errors and returns null, or returns a function that sends the checked data. */
  function checkAndSave<T>(result: z.ZodSafeParseResult<T>, send: (data: T) => Promise<StaffMember>) {
    if (!result.success) {
      setErrors(firstFieldErrors(z.flattenError(result.error).fieldErrors));
      return null;
    }
    return () => send(result.data);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    // Adding needs a password; editing only sends one if the box was filled in.
    const save = person
      ? checkAndSave(
          staffPatchSchema.safeParse({ name: values.name, email: values.email, ...(values.password ? { password: values.password } : {}) }),
          (data) => updateStaff(person.id, data),
        )
      : checkAndSave(staffCreateSchema.safeParse(values), createStaff);
    if (!save) return;

    setIsSaving(true);
    try {
      onSaved(await save());
    } catch (error) {
      showError(error);
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!person) return;
    setIsSaving(true);
    setFormError(null);
    try {
      await deleteStaff(person.id);
      onDeleted(person.id);
    } catch (error) {
      showError(error);
      setConfirmDelete(false);
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col gap-4">
      <FormError message={formError} />

      <div className="flex flex-col gap-4 px-4">
        <Field label="Name" htmlFor="staff-name" error={errors.name} required>
          <Input id="staff-name" value={values.name} onChange={(e) => setField("name", e.target.value)} aria-invalid={Boolean(errors.name)} />
        </Field>
        <Field label="Email (used to log in)" htmlFor="staff-email" error={errors.email} required>
          <Input
            id="staff-email"
            type="email"
            autoComplete="off"
            value={values.email}
            onChange={(e) => setField("email", e.target.value)}
            aria-invalid={Boolean(errors.email)}
          />
        </Field>
        <Field
          label={person ? "New password" : "Starting password"}
          htmlFor="staff-password"
          error={errors.password}
          required={!person}
          hint={person ? "Leave empty to keep their current password." : "At least 8 characters. Give it to them in person."}
        >
          <Input
            id="staff-password"
            type="password"
            autoComplete="new-password"
            value={values.password}
            onChange={(e) => setField("password", e.target.value)}
            aria-invalid={Boolean(errors.password)}
          />
        </Field>
      </div>

      <SheetFooter className="mt-auto">
        {confirmDelete ? (
          <div role="alert" className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <p>Delete {person?.name}&apos;s account? They won&apos;t be able to log in again.</p>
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
              {isSaving ? "Saving..." : person ? "Save changes" : "Add employee"}
            </Button>
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSaving}>
              Cancel
            </Button>
            {person && (
              <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)} disabled={isSaving}>
                Delete account
              </Button>
            )}
          </>
        )}
      </SheetFooter>
    </form>
  );
}
