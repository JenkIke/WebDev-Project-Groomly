/*
 * File: components/appointments/ClientPanel.tsx
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: The clients sidebar on the /appointments page. Searches the
 * account's clients (GET /api/clients, same search as the Clients page) and
 * lists each with their dogs. Dogs can be dragged onto the calendar to book
 * them; a client with exactly one dog can be dragged as a whole. If a client
 * isn't on file yet, "Add client" opens the client form, then the dog form,
 * since an appointment is always for a dog. Clients without a dog get an
 * "Add dog" button.
 */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GripVertical, PawPrint, Plus, Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClientFormSheet } from "@/components/clients/ClientFormSheet";
import { DogFormSheet } from "@/components/dogs/DogFormSheet";
import { createClient, createDog, listClients, type ClientPage } from "@/lib/api-client";
import { clientFullName, type ClientSummary } from "@/lib/clients";
import { cn } from "@/lib/utils";

/** How long to wait after the last keystroke before searching. */
const SEARCH_DELAY_MS = 300;

/** What the calendar needs to know about a dog being dragged. */
export type DraggedDog = {
  dogId: string;
  dogName: string;
  clientId: string;
  clientName: string;
};

type ClientPanelProps = {
  onDogDragStart: (dog: DraggedDog) => void;
  onDogDragEnd: () => void;
};

export function ClientPanel({ onDogDragStart, onDogDragEnd }: ClientPanelProps) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<ClientPage | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);

  const [isAddClientOpen, setIsAddClientOpen] = useState(false);
  const [dogOwner, setDogOwner] = useState<{ id: string; name: string } | null>(null);

  // ---- Load clients (debounced, cancelled if superseded) ----
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      listClients(query, 1, controller.signal)
        .then((page) => {
          setResult(page);
          setLoadError(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) setLoadError(true);
        });
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, reloadCount]);

  const reload = () => setReloadCount((count) => count + 1);

  function startDrag(event: React.DragEvent, client: ClientSummary, dog: { id: string; name: string }) {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("text/plain", dog.name); // needed for Firefox to start the drag
    onDogDragStart({
      dogId: dog.id,
      dogName: dog.name,
      clientId: client.id,
      clientName: clientFullName(client),
    });
  }

  const clients = result?.clients ?? [];
  const total = result?.total ?? 0;

  return (
    <aside className="hidden w-72 shrink-0 flex-col border-l bg-sidebar md:flex" aria-label="Clients">
      {/* ---- Header ---- */}
      <div className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b px-3">
        <div>
          <h2 className="font-semibold leading-tight">Clients</h2>
          <p className="text-xs text-muted-foreground">Drag a dog onto the calendar</p>
        </div>
        <Button variant="outline" size="icon" aria-label="Add client" title="Add client" onClick={() => setIsAddClientOpen(true)}>
          <UserPlus />
        </Button>
      </div>

      {/* ---- Search ---- */}
      <div className="shrink-0 border-b p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clients or dogs"
            aria-label="Search clients"
            className="h-9 bg-background pl-8"
          />
        </div>
      </div>

      {/* ---- List ---- */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {loadError ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center text-sm">
            <p>Couldn&apos;t load clients.</p>
            <Button variant="outline" size="sm" onClick={reload}>
              Try again
            </Button>
          </div>
        ) : result === null ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading clients...</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {clients.map((client) => {
              const onlyDog = client.dogs.length === 1 ? client.dogs[0] : null;
              return (
                <li
                  key={client.id}
                  draggable={onlyDog !== null}
                  onDragStart={onlyDog ? (e) => startDrag(e, client, onlyDog) : undefined}
                  onDragEnd={onDogDragEnd}
                  className={cn(
                    "rounded-lg border bg-card p-2.5 shadow-xs",
                    onlyDog && "cursor-grab transition-colors hover:border-primary/50 active:cursor-grabbing",
                  )}
                >
                  <div className="flex items-start gap-1.5">
                    {onlyDog && <GripVertical className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                    <Link
                      href={`/clients/${client.id}`}
                      draggable={false}
                      className="min-w-0 truncate text-sm font-medium hover:underline"
                    >
                      {clientFullName(client)}
                    </Link>
                  </div>

                  {client.dogs.length === 0 ? (
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">No dogs yet</span>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => setDogOwner({ id: client.id, name: clientFullName(client) })}
                      >
                        <Plus /> Add dog
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {client.dogs.map((dog) => (
                        <span
                          key={dog.id}
                          draggable
                          onDragStart={(e) => startDrag(e, client, dog)}
                          onDragEnd={onDogDragEnd}
                          title={`Drag ${dog.name} onto the calendar`}
                          className="inline-flex cursor-grab items-center gap-1 rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-900 transition-colors hover:bg-sky-100 active:cursor-grabbing"
                        >
                          <PawPrint className="size-3" />
                          {dog.name}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}

            {/* No match, or no clients yet: offer to add one */}
            {clients.length === 0 && (
              <li className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-4 text-center">
                <p className="text-sm font-medium">{query ? `No clients match "${query}".` : "No clients yet."}</p>
                <Button size="sm" onClick={() => setIsAddClientOpen(true)}>
                  <UserPlus /> Add client
                </Button>
              </li>
            )}

            {total > clients.length && (
              <li className="px-1 text-center text-xs text-muted-foreground">
                Showing {clients.length} of {total}. Search to find others.
              </li>
            )}
          </ul>
        )}
      </div>

      {/* ---- Always-visible add button at the bottom ---- */}
      {clients.length > 0 && (
        <div className="shrink-0 border-t p-3">
          <Button variant="outline" className="w-full" onClick={() => setIsAddClientOpen(true)}>
            <UserPlus /> Client not listed? Add client
          </Button>
        </div>
      )}

      {/* ---- Forms ---- */}
      <ClientFormSheet
        open={isAddClientOpen}
        onOpenChange={setIsAddClientOpen}
        onSave={async (values) => {
          const created = await createClient(values); // errors are shown by the form
          // Show the new client, then ask for their dog (appointments are per dog).
          setQuery(`${created.firstName} ${created.lastName}`);
          reload();
          setDogOwner({ id: created.id, name: clientFullName(created) });
        }}
      />
      <DogFormSheet
        open={dogOwner !== null}
        onOpenChange={(open) => {
          if (!open) setDogOwner(null);
        }}
        ownerName={dogOwner?.name ?? ""}
        onSave={async (values) => {
          if (!dogOwner) return;
          await createDog(dogOwner.id, values);
          reload();
        }}
      />
    </aside>
  );
}
