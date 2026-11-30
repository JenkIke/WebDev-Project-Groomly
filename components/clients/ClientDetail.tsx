/*
 * File: components/clients/ClientDetail.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-11-29
 * Description: Main view of the /clients/[id] page. Its input is the route
 * params promise from the page, which React's use() hook unwraps to get the
 * client id; the client and their dogs are then looked up with useClients().
 * The component shows the client's contact details and notes, lists each dog
 * with handling warnings, allergies and vaccination status, and lets staff
 * edit the client in a slide-out form or delete them after a confirmation
 * step. Outputs are the rendered profile and calls to updateClient or
 * deleteClient; deleting returns the user to the client list.
 */
"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mail, MapPin, MessageSquare, Pencil, Phone, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ClientFormSheet } from "@/components/clients/ClientFormSheet";
import { useClients } from "@/components/clients/ClientsProvider";
import {
  PREFERRED_CONTACT_LABELS,
  clientFullName,
  dogAge,
  formatDate,
  formatTimestampDate,
  vaccinationStatus,
  type Dog,
  type VaccinationStatus,
} from "@/lib/clients";

type ClientDetailProps = {
  params: Promise<{ id: string }>;
};

export function ClientDetail({ params }: ClientDetailProps) {
  const { id } = use(params);
  const router = useRouter();
  const { getClient, getDogsForClient, updateClient, deleteClient } = useClients();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);

  const client = getClient(id);

  // ---- Just deleted: render nothing while navigating back to the list ----
  if (isDeleted) return null;

  // ---- Not found (bad id) ----
  // TODO: once clients come from the database, look the client up in the
  // server page and call notFound() there so the response is a real 404.
  // That can't be done yet because new clients exist only in the browser.
  if (!client) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col items-start gap-4 p-4 md:p-6">
        <h1 className="text-2xl font-bold">Client not found</h1>
        <p className="text-muted-foreground">This client may have been deleted.</p>
        <Link href="/clients" className={buttonVariants({ variant: "outline" })}>
          <ArrowLeft /> Back to clients
        </Link>
      </div>
    );
  }

  const dogs = getDogsForClient(client.id);

  function handleDelete() {
    setIsDeleted(true); // prevents a flash of "Client not found" before navigation
    deleteClient(id);
    router.push("/clients");
  }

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
            <p className="text-sm text-muted-foreground">
              Client since {formatTimestampDate(client.createdAt)}
            </p>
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
          <p className="text-sm">
            Delete <strong>{clientFullName(client)}</strong>
            {dogs.length > 0 && ` and their ${dogs.length} ${dogs.length === 1 ? "dog" : "dogs"}`}?
            This cannot be undone.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsConfirmingDelete(false)}>
              Cancel
            </Button>
            <Button
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={handleDelete}
            >
              Yes, delete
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
              <a href={`tel:${client.phone}`} className="hover:underline">
                {client.phone}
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

          <div className="border-t pt-4">
            <h2 className="mb-1 font-semibold">Notes</h2>
            <p className="text-sm whitespace-pre-line text-muted-foreground">
              {client.notes || "No notes yet."}
            </p>
          </div>
        </section>

        {/* ---- Dogs ---- */}
        <section className="flex flex-col gap-3 lg:col-span-2">
          <h2 className="font-semibold">
            Dogs <span className="font-normal text-muted-foreground">({dogs.length})</span>
          </h2>
          {dogs.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No dogs on file for this client yet.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {dogs.map((dog) => (
                <DogCard key={dog.id} dog={dog} />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ---- Edit client form ---- */}
      <ClientFormSheet
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        client={client}
        onSave={(values) => updateClient(client.id, values)}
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

const VACCINATION_BADGE: Record<VaccinationStatus, { label: string; className: string }> = {
  expired: { label: "Expired", className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  expiring: { label: "Expiring soon", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  ok: { label: "Up to date", className: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" },
  unknown: { label: "Unknown", className: "bg-muted text-muted-foreground" },
};

/** One dog's summary: basics, handling warnings, allergies and vaccination status. */
function DogCard({ dog }: { dog: Dog }) {
  const status = vaccinationStatus(dog.vaccinationExpiry);
  const badge = VACCINATION_BADGE[status];

  return (
    <article className="flex flex-col gap-3 rounded-lg border p-4">
      <div>
        <h3 className="font-semibold">{dog.name}</h3>
        <p className="text-sm text-muted-foreground">
          {dog.breed} · {dogAge(dog.birthDate)} · {dog.weightKg} kg
        </p>
      </div>

      {/* Warnings staff must see before handling the dog */}
      {dog.temperament && (
        <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          <span className="font-medium">Temperament:</span> {dog.temperament}
        </p>
      )}
      {dog.allergies && (
        <p className="rounded-md bg-red-50 px-2.5 py-1.5 text-sm text-red-900 dark:bg-red-950/50 dark:text-red-200">
          <span className="font-medium">Allergies:</span> {dog.allergies}
        </p>
      )}

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Coat</dt>
        <dd>{dog.coatType || "—"}</dd>
        <dt className="text-muted-foreground">Preferred cut</dt>
        <dd>{dog.preferredCut || "—"}</dd>
        <dt className="text-muted-foreground">Vaccination</dt>
        <dd className="flex flex-wrap items-center gap-2">
          {formatDate(dog.vaccinationExpiry)}
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}>
            {badge.label}
          </span>
        </dd>
      </dl>
    </article>
  );
}
