/*
 * File: components/clients/ClientsProvider.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-11-29
 * Description: React context that holds the client and dog records for the
 * /clients pages and exposes add, update and delete actions. It is mounted in
 * app/clients/layout.tsx so the data is shared between the client list and the
 * client detail page while the user navigates. Inputs are the child components
 * plus the calls they make to addClient, updateClient and deleteClient; the
 * provider processes these with useState so the UI re-renders immediately.
 * Output is the useClients() hook. For now the data starts from sample records
 * in lib/clients.ts and lasts until the page is reloaded; when the database is
 * ready, these actions will call the /api/clients routes instead.
 */
"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  SAMPLE_CLIENTS,
  SAMPLE_DOGS,
  type Client,
  type ClientInput,
  type Dog,
} from "@/lib/clients";

// ---------------------------------------------------------------------------
// Context shape
// ---------------------------------------------------------------------------

type ClientsContextValue = {
  clients: Client[];
  dogs: Dog[];
  getClient: (id: string) => Client | undefined;
  getDogsForClient: (clientId: string) => Dog[];
  addClient: (input: ClientInput) => Client;
  updateClient: (id: string, input: ClientInput) => void;
  deleteClient: (id: string) => void;
};

const ClientsContext = createContext<ClientsContextValue | null>(null);

// ---------------------------------------------------------------------------
// Temporary in-browser store
// ---------------------------------------------------------------------------

/*
 * The provider unmounts when the user leaves /clients (e.g. goes to the
 * dashboard), which would reset its state. Keeping a copy at module level
 * lets changes survive that round trip until the page is fully reloaded.
 * It is only written in the browser (in an effect), so server renders always
 * start from the sample data. Remove this once the data comes from the API.
 */
const savedData: { clients: Client[]; dogs: Dog[] } = {
  clients: SAMPLE_CLIENTS,
  dogs: SAMPLE_DOGS,
};

/**
 * Generates a unique id. crypto.randomUUID() only exists on HTTPS or
 * localhost, so when the dev server is opened over the local network
 * (e.g. testing on a tablet) we build a v4 UUID from getRandomValues().
 */
function createId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function ClientsProvider({ children }: { children: React.ReactNode }) {
  const [clients, setClients] = useState<Client[]>(() => savedData.clients);
  const [dogs, setDogs] = useState<Dog[]>(() => savedData.dogs);

  // Keep the module-level copy in sync so the data outlives this provider.
  useEffect(() => {
    savedData.clients = clients;
    savedData.dogs = dogs;
  }, [clients, dogs]);

  const getClient = useCallback(
    (id: string) => clients.find((client) => client.id === id),
    [clients],
  );

  const getDogsForClient = useCallback(
    (clientId: string) => dogs.filter((dog) => dog.clientId === clientId),
    [dogs],
  );

  // Creates a client with a new id and timestamp (later: POST /api/clients).
  const addClient = useCallback((input: ClientInput) => {
    const newClient: Client = {
      ...input,
      id: createId(),
      createdAt: new Date().toISOString(),
    };
    setClients((current) => [...current, newClient]);
    return newClient;
  }, []);

  // Replaces a client's editable fields (later: PATCH /api/clients/[id]).
  const updateClient = useCallback((id: string, input: ClientInput) => {
    setClients((current) =>
      current.map((client) => (client.id === id ? { ...client, ...input } : client)),
    );
  }, []);

  // Removes a client and their dogs, like a cascading delete (later: DELETE /api/clients/[id]).
  const deleteClient = useCallback((id: string) => {
    setClients((current) => current.filter((client) => client.id !== id));
    setDogs((current) => current.filter((dog) => dog.clientId !== id));
  }, []);

  const value = useMemo(
    () => ({ clients, dogs, getClient, getDogsForClient, addClient, updateClient, deleteClient }),
    [clients, dogs, getClient, getDogsForClient, addClient, updateClient, deleteClient],
  );

  return <ClientsContext.Provider value={value}>{children}</ClientsContext.Provider>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

/** Access client data and actions. Must be used inside <ClientsProvider>. */
export function useClients(): ClientsContextValue {
  const context = useContext(ClientsContext);
  if (!context) {
    throw new Error("useClients must be used inside <ClientsProvider>");
  }
  return context;
}
