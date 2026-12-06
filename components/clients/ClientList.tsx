/*
 * File: components/clients/ClientList.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Main view of the /clients page (Client management service).
 * Inputs are the text typed in the search box and the current page number.
 * After the user stops typing for a moment, the component asks
 * GET /api/clients for that search and page (the server searches by name,
 * email, phone or dog name, sorts by last name and returns 25 per page),
 * cancelling any older request that is still running. Output is a responsive
 * list (a table on desktop, cards on phones) where each row links to
 * /clients/[id], plus an "Add client" button that saves through
 * POST /api/clients and opens the new client's page.
 */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClientFormSheet } from "@/components/clients/ClientFormSheet";
import { createClient, listClients, type ClientPage } from "@/lib/api-client";
import { CLIENTS_PAGE_SIZE, PREFERRED_CONTACT_LABELS, clientSortName, formatPhoneWithCode } from "@/lib/clients";

/** How long to wait after the last keystroke before searching. */
const SEARCH_DELAY_MS = 300;

export function ClientList() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ClientPage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [isAddOpen, setIsAddOpen] = useState(false);

  // ---- Load a page of clients (debounced, and cancelled if superseded) ----
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      listClients(query, page, controller.signal)
        .then((data) => {
          setResult(data);
          setLoadError(false);
          setIsLoading(false);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setLoadError(true);
          setIsLoading(false);
        });
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, page, reloadCount]);

  function handleSearchChange(value: string) {
    setQuery(value);
    setPage(1); // a new search always starts on the first page
    setIsLoading(true);
  }

  function goToPage(newPage: number) {
    setPage(newPage);
    setIsLoading(true);
  }

  // ---- Derived values for display ----
  const clients = result?.clients ?? [];
  const total = result?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / CLIENTS_PAGE_SIZE));
  const pageStart = (page - 1) * CLIENTS_PAGE_SIZE;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-6">
      {/* ---- Header ---- */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Clients</h1>
          <p className="text-sm text-muted-foreground">
            {result === null
              ? "Loading..."
              : query
                ? `${total} ${total === 1 ? "match" : "matches"}`
                : `${total} ${total === 1 ? "client" : "clients"} on file`}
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
      {loadError ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">Couldn&apos;t load clients.</p>
          <Button
            variant="outline"
            onClick={() => {
              setIsLoading(true);
              setReloadCount((count) => count + 1);
            }}
          >
            Try again
          </Button>
        </div>
      ) : result === null ? (
        <p className="py-10 text-center text-muted-foreground">Loading clients...</p>
      ) : clients.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">{query ? `No clients match "${query}".` : "No clients yet."}</p>
          <p className="text-sm text-muted-foreground">
            {query ? "Try a different name or phone number." : "Add your first client to get started."}
          </p>
        </div>
      ) : (
        // Dimmed while a newer search is loading, so stale results are obvious.
        <div className={`flex flex-col gap-4 transition-opacity ${isLoading ? "opacity-60" : ""}`} aria-busy={isLoading}>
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
                {clients.map((client) => (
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
                    <td className="px-4 py-3 whitespace-nowrap">{formatPhoneWithCode(client.phoneCountryCode, client.phone)}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {client.email || "—"}
                      {/* Opted out of reminder emails (link in an email, or set by staff) */}
                      {client.emailOptOut && (
                        <span className="ml-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-amber-800">Emails off</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {client.dogs.length > 0 ? client.dogs.map((dog) => dog.name).join(", ") : "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {PREFERRED_CONTACT_LABELS[client.preferredContact]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: cards */}
          <ul className="flex flex-col gap-2 md:hidden">
            {clients.map((client) => (
              <li key={client.id}>
                <Link
                  href={`/clients/${client.id}`}
                  className="block rounded-lg border p-3 transition-colors hover:bg-muted/40"
                >
                  <p className="font-medium">
                    {clientSortName(client)}
                    {client.emailOptOut && (
                      <span className="ml-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-amber-800">Emails off</span>
                    )}
                  </p>
                  <p className="text-sm">{formatPhoneWithCode(client.phoneCountryCode, client.phone)}</p>
                  <p className="text-sm text-muted-foreground">
                    {client.dogs.length > 0 ? `Dogs: ${client.dogs.map((dog) => dog.name).join(", ")}` : "No dogs yet"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>

          {/* Pagination controls (only shown when there is more than one page) */}
          {pageCount > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-muted-foreground">
                Showing {pageStart + 1}–{pageStart + clients.length} of {total}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => goToPage(page - 1)} disabled={page === 1}>
                  <ChevronLeft /> Previous
                </Button>
                <span>
                  Page {page} of {pageCount}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(page + 1)}
                  disabled={page >= pageCount}
                >
                  Next <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---- Add client form ---- */}
      <ClientFormSheet
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        onSave={async (values) => {
          const created = await createClient(values); // errors are shown by the form
          router.push(`/clients/${created.id}`);
        }}
      />
    </div>
  );
}
