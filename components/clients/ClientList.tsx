/*
 * File: components/clients/ClientList.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-11-29
 * Description: Main view of the /clients page (Client management service).
 * Inputs are the client and dog records from useClients(), the text typed in
 * the search box and the current page number. The component filters clients by
 * name, phone, email or dog name, sorts them by last name and splits the result
 * into pages of 25, matching the GET /api/clients design. Output is a
 * responsive list (a table on desktop, cards on phones) where each row links
 * to /clients/[id], plus an "Add client" button that opens the client form.
 */
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClientFormSheet } from "@/components/clients/ClientFormSheet";
import { useClients } from "@/components/clients/ClientsProvider";
import {
  CLIENTS_PAGE_SIZE,
  PREFERRED_CONTACT_LABELS,
  clientMatchesQuery,
  clientSortName,
} from "@/lib/clients";

export function ClientList() {
  const router = useRouter();
  const { clients, dogs, addClient } = useClients();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [isAddOpen, setIsAddOpen] = useState(false);

  // ---- Group dogs by owner so each row can show its dogs ----
  const dogsByClient = useMemo(() => {
    const map = new Map<string, typeof dogs>();
    for (const dog of dogs) {
      map.set(dog.clientId, [...(map.get(dog.clientId) ?? []), dog]);
    }
    return map;
  }, [dogs]);

  // ---- Search, then sort by last name ----
  const filteredClients = useMemo(() => {
    return clients
      .filter((client) => clientMatchesQuery(client, dogsByClient.get(client.id) ?? [], query))
      .sort((a, b) => clientSortName(a).localeCompare(clientSortName(b)));
  }, [clients, dogsByClient, query]);

  // ---- Pagination (25 per page) ----
  const pageCount = Math.max(1, Math.ceil(filteredClients.length / CLIENTS_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * CLIENTS_PAGE_SIZE;
  const visibleClients = filteredClients.slice(pageStart, pageStart + CLIENTS_PAGE_SIZE);

  function handleSearchChange(value: string) {
    setQuery(value);
    setPage(1); // a new search always starts on the first page
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-6">
      {/* ---- Header ---- */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Clients</h1>
          <p className="text-sm text-muted-foreground">
            {clients.length} {clients.length === 1 ? "client" : "clients"} on file
          </p>
        </div>
        <Button onClick={() => setIsAddOpen(true)} size="lg">
          <Plus /> Add client
        </Button>
      </div>

      {/* ---- Search ---- */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Search by name, phone, email or dog name"
          aria-label="Search clients"
          className="h-9 pl-8"
        />
      </div>

      {/* ---- Results ---- */}
      {filteredClients.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">
            {query ? `No clients match "${query}".` : "No clients yet."}
          </p>
          <p className="text-sm text-muted-foreground">
            {query ? "Try a different name or phone number." : "Add your first client to get started."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-lg border md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">Phone</th>
                  <th className="px-4 py-2.5 font-medium">Email</th>
                  <th className="px-4 py-2.5 font-medium">Dogs</th>
                  <th className="px-4 py-2.5 font-medium">Contact by</th>
                </tr>
              </thead>
              <tbody>
                {visibleClients.map((client) => {
                  const clientDogs = dogsByClient.get(client.id) ?? [];
                  return (
                    <tr
                      key={client.id}
                      onClick={() => router.push(`/clients/${client.id}`)}
                      className="cursor-pointer border-t transition-colors hover:bg-muted/40"
                    >
                      <td className="px-4 py-3 font-medium">
                        {/* stopPropagation stops the row's onClick from navigating a second time */}
                        <Link
                          href={`/clients/${client.id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="hover:underline"
                        >
                          {clientSortName(client)}
                        </Link>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{client.phone}</td>
                      <td className="px-4 py-3 text-muted-foreground">{client.email || "—"}</td>
                      <td className="px-4 py-3">
                        {clientDogs.length > 0 ? clientDogs.map((dog) => dog.name).join(", ") : "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {PREFERRED_CONTACT_LABELS[client.preferredContact]}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile: cards */}
          <ul className="flex flex-col gap-2 md:hidden">
            {visibleClients.map((client) => {
              const clientDogs = dogsByClient.get(client.id) ?? [];
              return (
                <li key={client.id}>
                  <Link
                    href={`/clients/${client.id}`}
                    className="block rounded-lg border p-3 transition-colors hover:bg-muted/40"
                  >
                    <p className="font-medium">{clientSortName(client)}</p>
                    <p className="text-sm">{client.phone}</p>
                    <p className="text-sm text-muted-foreground">
                      {clientDogs.length > 0
                        ? `Dogs: ${clientDogs.map((dog) => dog.name).join(", ")}`
                        : "No dogs yet"}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Pagination controls (only shown when there is more than one page) */}
          {pageCount > 1 && (
            <div className="flex items-center justify-between text-sm">
              <p className="text-muted-foreground">
                Showing {pageStart + 1}–{pageStart + visibleClients.length} of {filteredClients.length}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft /> Previous
                </Button>
                <span>
                  Page {currentPage} of {pageCount}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage === pageCount}
                >
                  Next <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ---- Add client form ---- */}
      <ClientFormSheet
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        onSave={(values) => {
          const created = addClient(values);
          router.push(`/clients/${created.id}`);
        }}
      />
    </div>
  );
}
