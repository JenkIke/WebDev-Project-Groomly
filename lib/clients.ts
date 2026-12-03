/*
 * File: lib/clients.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-11-29
 * Description: Shared types, sample data and helper functions for the client
 * management pages. The Client and Dog types mirror the fields in the Groomly
 * data model (Architecture Design, Figure 2) so the pages will not need to
 * change shape when the real database and /api/clients routes are connected.
 * Inputs are plain client and dog objects; the helpers process them to build
 * display names, calculate a dog's age, check vaccination expiry, validate
 * phone numbers, format dates in the salon's time zone and match a search query. Outputs are typed sample records and the derived values the
 * client list and client detail components display.
 */

// ---------------------------------------------------------------------------
// Types (match the Client and Dog entities in the architecture data model)
// ---------------------------------------------------------------------------

export const PREFERRED_CONTACT_OPTIONS = ["PHONE", "EMAIL", "TEXT"] as const;
export type PreferredContact = (typeof PREFERRED_CONTACT_OPTIONS)[number];

export const PREFERRED_CONTACT_LABELS: Record<PreferredContact, string> = {
  PHONE: "Phone call",
  EMAIL: "Email",
  TEXT: "Text message",
};

export type Client = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  address: string;
  preferredContact: PreferredContact;
  notes: string;
  createdAt: string; // ISO timestamp
};

/** The editable fields of a client (everything except id and createdAt). */
export type ClientInput = Omit<Client, "id" | "createdAt">;

export type Dog = {
  id: string;
  clientId: string;
  name: string;
  breed: string;
  birthDate: string; // ISO date (yyyy-mm-dd)
  weightKg: number;
  coatType: string;
  temperament: string;
  allergies: string;
  vaccinationExpiry: string; // ISO date (yyyy-mm-dd)
  preferredCut: string;
  photoUrl: string;
};

/** Number of clients shown per page (matches GET /api/clients, 25 per page). */
export const CLIENTS_PAGE_SIZE = 25;

/** Vaccinations expiring within this many days are flagged on the page. */
export const VACCINATION_WARNING_DAYS = 30;

/** Times are stored in UTC and shown in the salon's time zone (Architecture Design, section 3). */
export const SALON_TIME_ZONE = "America/Edmonton";

// ---------------------------------------------------------------------------
// Sample data (temporary, replaced by the database later)
// ---------------------------------------------------------------------------

export const SAMPLE_CLIENTS: Client[] = [
  {
    id: "c-1001",
    firstName: "Sarah",
    lastName: "Thompson",
    phone: "403-555-0142",
    email: "sarah.thompson@example.com",
    address: "112 Elbow Dr SW, Calgary, AB",
    preferredContact: "TEXT",
    notes: "Prefers morning appointments. Usually books every 6 weeks.",
    createdAt: "2026-09-14T16:20:00.000Z",
  },
  {
    id: "c-1002",
    firstName: "Marcus",
    lastName: "Lee",
    phone: "587-555-0198",
    email: "marcus.lee@example.com",
    address: "45 Kensington Rd NW, Calgary, AB",
    preferredContact: "EMAIL",
    notes: "",
    createdAt: "2026-10-02T18:05:00.000Z",
  },
  {
    id: "c-1003",
    firstName: "Priya",
    lastName: "Sharma",
    phone: "403-555-0177",
    email: "priya.sharma@example.com",
    address: "908 17 Ave SE, Calgary, AB",
    preferredContact: "PHONE",
    notes: "Two dogs, book them back to back.",
    createdAt: "2026-08-21T20:45:00.000Z",
  },
  {
    id: "c-1004",
    firstName: "Daniel",
    lastName: "Okafor",
    phone: "825-555-0121",
    email: "d.okafor@example.com",
    address: "3021 Bowness Rd NW, Calgary, AB",
    preferredContact: "TEXT",
    notes: "Pays by e-transfer.",
    createdAt: "2026-11-03T15:10:00.000Z",
  },
  {
    id: "c-1005",
    firstName: "Emily",
    lastName: "Nguyen",
    phone: "403-555-0163",
    email: "emily.nguyen@example.com",
    address: "77 Mahogany Blvd SE, Calgary, AB",
    preferredContact: "EMAIL",
    notes: "",
    createdAt: "2026-07-30T17:30:00.000Z",
  },
  {
    id: "c-1006",
    firstName: "Robert",
    lastName: "Gagnon",
    phone: "587-555-0110",
    email: "rgagnon@example.com",
    address: "1450 Centre St N, Calgary, AB",
    preferredContact: "PHONE",
    notes: "Hard of hearing; speak clearly on calls.",
    createdAt: "2026-06-11T19:00:00.000Z",
  },
];

export const SAMPLE_DOGS: Dog[] = [
  {
    id: "d-2001",
    clientId: "c-1001",
    name: "Bella",
    breed: "Golden Retriever",
    birthDate: "2021-04-12",
    weightKg: 29.5,
    coatType: "Double coat",
    temperament: "Friendly, gets anxious with the dryer",
    allergies: "Oatmeal shampoo",
    vaccinationExpiry: "2027-03-01",
    preferredCut: "Teddy trim, #4 blade on body",
    photoUrl: "",
  },
  {
    id: "d-2002",
    clientId: "c-1002",
    name: "Max",
    breed: "Miniature Schnauzer",
    birthDate: "2019-09-30",
    weightKg: 7.8,
    coatType: "Wiry",
    temperament: "Nips during nail trims, use muzzle",
    allergies: "",
    vaccinationExpiry: "2026-12-10",
    preferredCut: "Schnauzer cut, #10 blade",
    photoUrl: "",
  },
  {
    id: "d-2003",
    clientId: "c-1003",
    name: "Luna",
    breed: "Shih Tzu",
    birthDate: "2022-01-05",
    weightKg: 5.2,
    coatType: "Long, silky",
    temperament: "Calm",
    allergies: "",
    vaccinationExpiry: "2027-06-15",
    preferredCut: "Puppy cut, #7 blade",
    photoUrl: "",
  },
  {
    id: "d-2004",
    clientId: "c-1003",
    name: "Milo",
    breed: "Cockapoo",
    birthDate: "2023-05-20",
    weightKg: 9.1,
    coatType: "Curly",
    temperament: "Very energetic, needs two people for bath",
    allergies: "Chicken (no treats with chicken)",
    vaccinationExpiry: "2026-11-20",
    preferredCut: "Lamb cut, longer on legs",
    photoUrl: "",
  },
  {
    id: "d-2005",
    clientId: "c-1004",
    name: "Rocky",
    breed: "Boxer",
    birthDate: "2020-11-02",
    weightKg: 31.0,
    coatType: "Short",
    temperament: "Friendly",
    allergies: "",
    vaccinationExpiry: "2027-01-22",
    preferredCut: "Bath and brush only",
    photoUrl: "",
  },
  {
    id: "d-2006",
    clientId: "c-1006",
    name: "Daisy",
    breed: "Bichon Frise",
    birthDate: "2018-03-14",
    weightKg: 6.4,
    coatType: "Curly",
    temperament: "Senior dog, sensitive hips",
    allergies: "",
    vaccinationExpiry: "2027-02-08",
    preferredCut: "Round head, #5 blade",
    photoUrl: "",
  },
];

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

/** "Thompson, Sarah" style name used for sorting and lists. */
export function clientSortName(client: Client): string {
  return `${client.lastName}, ${client.firstName}`;
}

/** "Sarah Thompson" style name used for headings. */
export function clientFullName(client: Client): string {
  return `${client.firstName} ${client.lastName}`;
}

/** Strips everything except digits so "403-555-0142" matches "4035550142". */
function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * True for a North American phone number: 10 digits, or 11 digits starting
 * with the country code 1. Punctuation and spaces are ignored.
 */
export function isValidPhone(phone: string): boolean {
  const digits = digitsOnly(phone);
  return digits.length === 10 || (digits.length === 11 && digits.startsWith("1"));
}

/**
 * Returns true when the client (or one of their dogs) matches the query.
 * Matches on name, phone, email and dog name, ignoring case and phone punctuation.
 */
export function clientMatchesQuery(client: Client, dogs: Dog[], query: string): boolean {
  const text = query.trim().toLowerCase();
  if (text === "") return true;

  const nameMatch = clientFullName(client).toLowerCase().includes(text)
    || clientSortName(client).toLowerCase().includes(text);
  const emailMatch = client.email.toLowerCase().includes(text);
  const queryDigits = digitsOnly(text);
  const phoneMatch = queryDigits.length > 0 && digitsOnly(client.phone).includes(queryDigits);
  const dogMatch = dogs.some((dog) => dog.name.toLowerCase().includes(text));

  return nameMatch || emailMatch || phoneMatch || dogMatch;
}

/** Parses a yyyy-mm-dd string as a local date (avoids the UTC off-by-one-day bug). */
function parseLocalDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Formats a yyyy-mm-dd string for display, e.g. "Mar 1, 2027". */
export function formatDate(isoDate: string): string {
  if (!isoDate) return "—";
  return parseLocalDate(isoDate).toLocaleDateString("en-CA", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Formats a UTC timestamp as a date in the salon's time zone, so a client
 * added at 8 PM in Calgary shows that day, not the next UTC day.
 */
export function formatTimestampDate(isoTimestamp: string): string {
  if (!isoTimestamp) return "—";
  return new Date(isoTimestamp).toLocaleDateString("en-CA", {
    timeZone: SALON_TIME_ZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Age in whole years, or months for dogs under a year old. */
export function dogAge(birthDate: string, today: Date = new Date()): string {
  if (!birthDate) return "Unknown age";
  const born = parseLocalDate(birthDate);
  let months = (today.getFullYear() - born.getFullYear()) * 12 + (today.getMonth() - born.getMonth());
  if (today.getDate() < born.getDate()) months -= 1;
  if (months < 12) return `${Math.max(months, 0)} mo`;
  const years = Math.floor(months / 12);
  return `${years} yr${years === 1 ? "" : "s"}`;
}

export type VaccinationStatus = "expired" | "expiring" | "ok" | "unknown";

/** Classifies a vaccination expiry date relative to today. */
export function vaccinationStatus(expiry: string, today: Date = new Date()): VaccinationStatus {
  if (!expiry) return "unknown";
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysLeft = (parseLocalDate(expiry).getTime() - startOfToday.getTime()) / 86_400_000;
  if (daysLeft < 0) return "expired";
  if (daysLeft <= VACCINATION_WARNING_DAYS) return "expiring";
  return "ok";
}
