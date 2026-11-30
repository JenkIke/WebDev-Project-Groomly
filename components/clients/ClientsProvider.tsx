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
 * in lib/clients.ts; when the database is ready, these actions will call the
 * /api/clients routes instead of only changing local state.
 */
"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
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
// Provider
// ---------------------------------------------------------------------------

export function ClientsProvider({ children }: { children: React.ReactNode }) {
  const [clients, setClients] = useState<Client[]>(SAMPLE_CLIENTS);
  const [dogs, setDogs] = useState<Dog[]>(SAMPLE_DOGS);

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
      id: crypto.randomUUID(),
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
