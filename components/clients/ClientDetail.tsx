/*
 * File: components/clients/ClientDetail.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Main view of the /clients/[id] page. Its input is the route
 * params promise from the page, which React's use() hook unwraps to get the
 * client id. The component loads the client and their dogs from
 * GET /api/clients/[id] in an effect (cancelling the request if the user
 * leaves), then shows the contact details, notes and a card per dog. Staff
 * can edit or delete the client (PUT / DELETE /api/clients/[id]) and add,
 * edit or delete dogs (POST /api/dogs, PUT / DELETE /api/dogs/[id]); each
 * change updates the page straight from the server's response. Outputs are
 * the rendered profile, plus loading, not-found and error states.
 */
"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bell, BellOff, Mail, MapPin, MessageSquare, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ClientFormSheet } from "@/components/clients/ClientFormSheet";
import { Switch } from "@/components/Switch";
import { DogCard } from "@/components/dogs/DogCard";
import { DogFormSheet } from "@/components/dogs/DogFormSheet";
import { VisitHistory } from "@/components/clients/VisitHistory";
import {
  ApiError,
  createDog,
  deleteClient,
  deleteDog,
  getClient,
  setClientEmailOptOut,
  updateClient,
  updateDog,
} from "@/lib/api-client";
import {
  PREFERRED_CONTACT_LABELS,
  clientFullName,
  formatPhoneWithCode,
  telHref,
  formatTimestampDate,
  type Client,
  type ClientInput,
  type Dog,
  type DogInput,
} from "@/lib/clients";

type LoadStatus = "loading" | "ready" | "notFound" | "error";

/** Keeps the dog list in alphabetical order, like the API returns it. */
function sortDogs(dogs: Dog[]): Dog[] {
  return [...dogs].sort((a, b) => a.name.localeCompare(b.name));
}

type ClientDetailProps = {
  params: Promise<{ id: string }>;
};

export function ClientDetail({ params }: ClientDetailProps) {
  const { id } = use(params);
  const router = useRouter();

  // ---- Loaded data ----
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [client, setClient] = useState<Client | null>(null);
  const [dogs, setDogs] = useState<Dog[]>([]);
  const [reloadCount, setReloadCount] = useState(0);

  // ---- UI state ----
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleted, setIsDeleted] = useState(false);
  const [isDogSheetOpen, setIsDogSheetOpen] = useState(false);
  const [editingDog, setEditingDog] = useState<Dog | undefined>(undefined);

  // ---- Load the client and their dogs ----
  useEffect(() => {
    const controller = new AbortController();
    getClient(id, controller.signal)
      .then((data) => {
        setClient(data.client);
        setDogs(data.dogs);
        setStatus("ready");
      })
      .catch((error) => {
        if (controller.signal.aborted) return; // user left the page
        setStatus(error instanceof ApiError && error.status === 404 ? "notFound" : "error");
      });
    return () => controller.abort();
  }, [id, reloadCount]);

  // ---- Client actions ----
  async function handleSaveClient(values: ClientInput) {
    const saved = await updateClient(id, values); // errors are shown by the form
    setClient(saved);
  }

  async function handleDeleteClient() {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteClient(id);
      setIsDeleted(true); // render nothing while navigating back to the list
      router.push("/clients");
    } catch (error) {
      setDeleteError(error instanceof ApiError ? error.message : "Could not delete. Please try again.");
      setIsDeleting(false);
    }
  }

  // ---- Dog actions ----
  function openAddDog() {
    setEditingDog(undefined);
    setIsDogSheetOpen(true);
  }

  function openEditDog(dog: Dog) {
    setEditingDog(dog);
    setIsDogSheetOpen(true);
  }

  async function handleSaveDog(values: DogInput) {
    if (editingDog) {
      const saved = await updateDog(editingDog.id, values);
      setDogs((current) => sortDogs(current.map((dog) => (dog.id === saved.id ? saved : dog))));
    } else {
      const created = await createDog(id, values);
      setDogs((current) => sortDogs([...current, created]));
    }
  }

  async function handleDeleteDog(dogId: string) {
    await deleteDog(dogId); // DogCard shows the error if this throws
    setDogs((current) => current.filter((dog) => dog.id !== dogId));
  }

  // ---- Loading, deleted, not found and error states ----
  if (isDeleted) return null;

  if (status === "loading") {
    return <p className="mx-auto max-w-5xl p-4 text-muted-foreground md:p-6">Loading client...</p>;
  }

  if (status === "notFound" || status === "error" || !client) {
    const notFound = status === "notFound";
    return (
      <div className="mx-auto flex max-w-5xl flex-col items-start gap-4 p-4 md:p-6">
        <h1 className="text-2xl font-bold">{notFound ? "Client not found" : "Couldn't load this client"}</h1>
        <p className="text-muted-foreground">
          {notFound ? "This client may have been deleted." : "Check your connection and try again."}
        </p>
        <div className="flex gap-2">
          {!notFound && (
            <Button
              onClick={() => {
                setStatus("loading");
                setReloadCount((count) => count + 1);
              }}
            >
              Try again
            </Button>
          )}
          <Link href="/clients" className={buttonVariants({ variant: "outline" })}>
            <ArrowLeft /> Back to clients
          </Link>
        </div>
      </div>
    );
  }

  // ---- Profile ----
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-6">
      {/* ---- Header ---- */}
      <div className="flex flex-col gap-4">
        <Link
          href="/clients"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> All clients
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">{clientFullName(client)}</h1>
            <p className="text-sm text-muted-foreground">Client since {formatTimestampDate(client.createdAt)}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsEditOpen(true)}>
              <Pencil /> Edit
            </Button>
            <Button variant="destructive" onClick={() => setIsConfirmingDelete(true)}>
              <Trash2 /> Delete
            </Button>
          </div>
        </div>
      </div>

      {/* ---- Delete confirmation ---- */}
      {isConfirmingDelete && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="text-sm">
            <p>
              Delete <strong>{clientFullName(client)}</strong>
              {dogs.length > 0 && ` and their ${dogs.length} ${dogs.length === 1 ? "dog" : "dogs"}`}? This cannot be
              undone.
            </p>
            {deleteError && <p className="mt-1 text-destructive">{deleteError}</p>}
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsConfirmingDelete(false);
                setDeleteError(null);
              }}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={handleDeleteClient}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Yes, delete"}
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ---- Contact details ---- */}
        <section className="flex flex-col gap-4 rounded-lg border p-4 lg:col-span-1">
          <h2 className="font-semibold">Contact</h2>
          <ul className="flex flex-col gap-3 text-sm">
            <ContactRow icon={<Phone className="size-4" />} label="Phone">
              <a href={telHref(client.phoneCountryCode, client.phone)} className="hover:underline">
                {formatPhoneWithCode(client.phoneCountryCode, client.phone)}
              </a>
            </ContactRow>
            <ContactRow icon={<Mail className="size-4" />} label="Email">
              {client.email ? (
                <a href={`mailto:${client.email}`} className="break-all hover:underline">
                  {client.email}
                </a>
              ) : (
                "—"
              )}
            </ContactRow>
            <ContactRow icon={<MapPin className="size-4" />} label="Address">
              {client.address || "—"}
            </ContactRow>
            <ContactRow icon={<MessageSquare className="size-4" />} label="Preferred contact">
              {PREFERRED_CONTACT_LABELS[client.preferredContact]}
            </ContactRow>
          </ul>

          {/* Reminder email opt-in / opt-out (see EmailPreference below) */}
          <EmailPreference client={client} onChange={setClient} />

          <div className="border-t pt-4">
            <h2 className="mb-1 font-semibold">Notes</h2>
            <p className="text-sm whitespace-pre-line text-muted-foreground">{client.notes || "No notes yet."}</p>
          </div>
        </section>

        {/* ---- Dogs ---- */}
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">
              Dogs <span className="font-normal text-muted-foreground">({dogs.length})</span>
            </h2>
            <Button size="sm" onClick={openAddDog}>
              <Plus /> Add dog
            </Button>
          </div>
          {dogs.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-6 text-center">
              <p className="text-sm text-muted-foreground">No dogs on file for this client yet.</p>
              <Button variant="outline" size="sm" onClick={openAddDog}>
                <Plus /> Add their first dog
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {dogs.map((dog) => (
                <DogCard
                  key={dog.id}
                  dog={dog}
                  onEdit={() => openEditDog(dog)}
                  onDelete={() => handleDeleteDog(dog.id)}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ---- Past and upcoming visits with their notes ---- */}
      <VisitHistory clientId={id} />

      {/* ---- Forms ---- */}
      <ClientFormSheet open={isEditOpen} onOpenChange={setIsEditOpen} client={client} onSave={handleSaveClient} />
      <DogFormSheet
        open={isDogSheetOpen}
        onOpenChange={setIsDogSheetOpen}
        ownerName={clientFullName(client)}
        dog={editingDog}
        onSave={handleSaveDog}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

type ContactRowProps = {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
};

function ContactRow({ icon, label, children }: ContactRowProps) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div>{children}</div>
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Reminder email opt-in / opt-out
// ---------------------------------------------------------------------------

type EmailPreferenceProps = {
  client: Client;
  onChange: (client: Client) => void; // gives the parent the updated client
};

/**
 * Shows whether this client gets reminder emails, with a button to change it.
 * A client opts out with the link in a reminder email; staff can opt them
 * back in here (or opt them out, e.g. if they ask by phone).
 */
function EmailPreference({ client, onChange }: EmailPreferenceProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(optedOut: boolean) {
    setIsSaving(true);
    setError(null);
    try {
      onChange(await setClientEmailOptOut(client.id, optedOut));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  // ON = gets reminder emails, OFF = opted out. One click flips it and saves.
  const receivesEmails = !client.emailOptOut;
  // Nothing to switch on when there's no email (unless they're opted out,
  // so staff can still clear an old opt-out)
  const noEmail = !client.email && !client.emailOptOut;

  return (
    // Amber when opted out so it stands out; plain border when opted in
    <div
      className={`flex flex-col gap-1 rounded-lg border p-3 text-sm ${
        client.emailOptOut ? "border-amber-200 bg-amber-50 text-amber-900" : ""
      }`}
    >
      {/* Label on the left, switch on the right. min-w-0 lets the text wrap
          in the narrow contact card on tablets instead of pushing the switch out. */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-2">
          {receivesEmails ? (
            <Bell className="mt-0.5 size-4 shrink-0 text-blue-600" />
          ) : (
            <BellOff className="mt-0.5 size-4 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-medium">Reminder emails</p>
            <p className={client.emailOptOut ? "" : "text-muted-foreground"}>
              {noEmail
                ? "No email on file."
                : client.emailOptOut
                  ? `Opted out since ${formatTimestampDate(client.emailOptOutAt)}.`
                  : isSaving
                    ? "Saving..."
                    : "On: sent about 24 hours before each appointment."}
            </p>
          </div>
        </div>
        <Switch
          checked={receivesEmails && !noEmail}
          onChange={(on) => change(!on)} // switch ON means NOT opted out
          disabled={isSaving || noEmail}
          label="Reminder emails"
        />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
