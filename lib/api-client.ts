/*
 * File: lib/api-client.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Typed functions the browser uses to call the Groomly REST API
 * (/api/clients, /api/dogs, /api/appointments, /api/settings, /api/services and
 * /api/users), so components never build fetch requests by hand. Inputs are ids, search text and client or dog form values. Each
 * function sends the matching HTTP method (GET, POST, PUT or DELETE) with a
 * JSON body, waits for the response asynchronously and parses it. Outputs
 * are the typed data from the server; a failed request throws an ApiError
 * holding the status code, the server's message and any per-field messages,
 * and a 401 (session expired) sends the user back to the login page.
 */
import type { Client, ClientInput, ClientSummary, Dog, DogInput, DogWithOwner } from "@/lib/clients";
import type { Settings } from "@/lib/settings";
import type { ServiceRecord, StaffMember } from "@/lib/admin";
import type { ReminderResponse } from "@/lib/reminders";
import type { AppointmentStatus, CalendarAppointment, ServiceOption, VisitNote } from "@/lib/booking";

// ---------------------------------------------------------------------------
// Error type and shared request function
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fieldErrors: Record<string, string[] | undefined> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });

  if (response.status === 401) {
    // Session expired: a full page load to /login (not router.push) also
    // clears any data from the old session. This module has no router anyway.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
    throw new ApiError(401, "You need to sign in.");
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
      fieldErrors?: Record<string, string[]>;
    };
    throw new ApiError(response.status, body.error ?? "Something went wrong.", body.fieldErrors);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

const jsonBody = (value: unknown) => JSON.stringify(value);

// ---------------------------------------------------------------------------
// Clients
// ---------------------------------------------------------------------------

export type ClientPage = { clients: ClientSummary[]; total: number; page: number; pageSize: number };

export function listClients(query: string, page: number, signal?: AbortSignal): Promise<ClientPage> {
  const params = new URLSearchParams({ q: query, page: String(page) });
  return request(`/api/clients?${params}`, { signal });
}

export function getClient(id: string, signal?: AbortSignal): Promise<{ client: Client; dogs: Dog[] }> {
  return request(`/api/clients/${encodeURIComponent(id)}`, { signal });
}

export async function createClient(input: ClientInput): Promise<Client> {
  const { client } = await request<{ client: Client }>("/api/clients", { method: "POST", body: jsonBody(input) });
  return client;
}

export async function updateClient(id: string, input: ClientInput): Promise<Client> {
  const { client } = await request<{ client: Client }>(`/api/clients/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: jsonBody(input),
  });
  return client;
}

export function deleteClient(id: string): Promise<void> {
  return request(`/api/clients/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Opts a client out of (true) or back into (false) reminder emails. */
export async function setClientEmailOptOut(id: string, optedOut: boolean): Promise<Client> {
  const { client } = await request<{ client: Client }>(`/api/clients/${encodeURIComponent(id)}/email-preference`, {
    method: "PUT",
    body: jsonBody({ optedOut }),
  });
  return client;
}

// ---------------------------------------------------------------------------
// Dogs
// ---------------------------------------------------------------------------

/** Search dogs by name, breed or owner (for the appointment booking form). */
export async function searchDogs(query: string, signal?: AbortSignal): Promise<DogWithOwner[]> {
  const { dogs } = await request<{ dogs: DogWithOwner[] }>(`/api/dogs?${new URLSearchParams({ q: query })}`, {
    signal,
  });
  return dogs;
}

export async function createDog(clientId: string, input: DogInput): Promise<Dog> {
  const { dog } = await request<{ dog: Dog }>("/api/dogs", {
    method: "POST",
    body: jsonBody({ ...input, clientId }),
  });
  return dog;
}

export async function updateDog(id: string, input: DogInput): Promise<Dog> {
  const { dog } = await request<{ dog: Dog }>(`/api/dogs/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: jsonBody(input),
  });
  return dog;
}

export function deleteDog(id: string): Promise<void> {
  return request(`/api/dogs/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Appointments and services (the /appointments calendar)
// ---------------------------------------------------------------------------

/** Appointments overlapping [from, to). */
export async function listAppointments(from: Date, to: Date, signal?: AbortSignal): Promise<CalendarAppointment[]> {
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  const { appointments } = await request<{ appointments: CalendarAppointment[] }>(`/api/appointments?${params}`, {
    signal,
    cache: "no-store",
  });
  return appointments;
}

export async function createAppointment(input: {
  dogId: string;
  startTime: string;
  endTime: string;
  serviceIds?: string[];
}): Promise<CalendarAppointment> {
  const { appointment } = await request<{ appointment: CalendarAppointment }>("/api/appointments", {
    method: "POST",
    body: jsonBody(input),
  });
  return appointment;
}

export async function updateAppointment(
  id: string,
  patch: { startTime?: string; endTime?: string; status?: AppointmentStatus; serviceIds?: string[] },
): Promise<CalendarAppointment> {
  const { appointment } = await request<{ appointment: CalendarAppointment }>(
    `/api/appointments/${encodeURIComponent(id)}`,
    { method: "PATCH", body: jsonBody(patch) },
  );
  return appointment;
}

export function deleteAppointment(id: string): Promise<void> {
  return request(`/api/appointments/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Adds a note to an appointment (e.g. "Found lice"). */
export async function addVisitNote(appointmentId: string, body: string): Promise<VisitNote> {
  const { note } = await request<{ note: VisitNote }>(`/api/appointments/${encodeURIComponent(appointmentId)}/notes`, {
    method: "POST",
    body: jsonBody({ body }),
  });
  return note;
}

export function deleteVisitNote(appointmentId: string, noteId: string): Promise<void> {
  return request(
    `/api/appointments/${encodeURIComponent(appointmentId)}/notes/${encodeURIComponent(noteId)}`,
    { method: "DELETE" },
  );
}

/** Every appointment for a client's dogs, newest first, with their notes. */
export async function getClientVisits(clientId: string, signal?: AbortSignal): Promise<CalendarAppointment[]> {
  const { appointments } = await request<{ appointments: CalendarAppointment[] }>(
    `/api/clients/${encodeURIComponent(clientId)}/visits`,
    { signal, cache: "no-store" },
  );
  return appointments;
}

export async function listServices(signal?: AbortSignal): Promise<ServiceOption[]> {
  const { services } = await request<{ services: ServiceOption[] }>("/api/services", { signal });
  return services;
}

// ---------------------------------------------------------------------------
// Price list and staff accounts (owner only: employees get 403)
// ---------------------------------------------------------------------------

/** Body for adding or replacing a service. */
export type ServiceInput = { name: string; basePrice: number; durationMin: number; active: boolean };

/** Every service, including hidden ones (owner only). */
export async function listAllServices(signal?: AbortSignal): Promise<ServiceRecord[]> {
  const { services } = await request<{ services: ServiceRecord[] }>("/api/services?all=1", { signal, cache: "no-store" });
  return services;
}

export async function createService(input: ServiceInput): Promise<ServiceRecord> {
  const { service } = await request<{ service: ServiceRecord }>("/api/services", { method: "POST", body: jsonBody(input) });
  return service;
}

export async function updateService(id: string, input: ServiceInput): Promise<ServiceRecord> {
  const { service } = await request<{ service: ServiceRecord }>(`/api/services/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: jsonBody(input),
  });
  return service;
}

/** Shows or hides a service on the booking form without touching its price. */
export async function setServiceActive(id: string, active: boolean): Promise<ServiceRecord> {
  const { service } = await request<{ service: ServiceRecord }>(`/api/services/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: jsonBody({ active }),
  });
  return service;
}

export async function deleteService(id: string): Promise<void> {
  await request(`/api/services/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** The owner and every employee of the salon. */
export async function listStaff(signal?: AbortSignal): Promise<StaffMember[]> {
  const { users } = await request<{ users: StaffMember[] }>("/api/users", { signal, cache: "no-store" });
  return users;
}

export async function createStaff(input: { name: string; email: string; password: string }): Promise<StaffMember> {
  const { user } = await request<{ user: StaffMember }>("/api/users", { method: "POST", body: jsonBody(input) });
  return user;
}

/** Any of: rename, new email, turn on/off, new password. */
export async function updateStaff(
  id: string,
  changes: Partial<{ name: string; email: string; active: boolean; password: string }>,
): Promise<StaffMember> {
  const { user } = await request<{ user: StaffMember }>(`/api/users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: jsonBody(changes),
  });
  return user;
}

export async function deleteStaff(id: string): Promise<void> {
  await request(`/api/users/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Settings (the signed-in groomer's own)
// ---------------------------------------------------------------------------

/** The settings plus the account's name and login email (read-only, for hints and the preview). */
export type SettingsResponse = { settings: Settings; account: { name: string; email: string } };

export function getSettings(signal?: AbortSignal): Promise<SettingsResponse> {
  return request("/api/settings", { signal });
}

export function updateSettings(input: Settings): Promise<SettingsResponse> {
  return request("/api/settings", { method: "PUT", body: jsonBody(input) });
}

/**
 * "Send a test email" on the Settings page: emails the groomer (only them) a
 * reminder built from the form values, saved or not. Returns where it went.
 */
export function sendSettingsTestEmail(input: Settings): Promise<{ sentTo: string }> {
  return request("/api/settings/test-email", { method: "POST", body: jsonBody(input) });
}

// ---------------------------------------------------------------------------
// Developer tools (blocked in production)
// ---------------------------------------------------------------------------

export type TestRemindersResult = {
  sent: string[]; // client names that were emailed
  skipped: { name: string; reason: string }[]; // no email, or opted out
  failed: string[]; // Gmail refused (check the terminal for the error)
};

/** DEV ONLY: sends a test reminder (fake appointment) to the chosen clients. */
export function sendTestReminders(clientIds: string[]): Promise<TestRemindersResult> {
  return request("/api/dev/test-reminders", { method: "POST", body: jsonBody({ clientIds }) });
}

// ---------------------------------------------------------------------------
// Reminders
// ---------------------------------------------------------------------------

// Retrieve appointment reminders for the signed-in user.
// Retrieve reminders belonging to the signed-in user.
export function listReminders(
  signal?: AbortSignal
): Promise<ReminderResponse> {
  return request<ReminderResponse>("/api/reminders", {
    signal,
    cache: "no-store",
  });
}