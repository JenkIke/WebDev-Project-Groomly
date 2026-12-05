/*
 * File: prisma/sample-data.ts
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Demo clients and dogs loaded by prisma/seed.ts so the app has
 * realistic data to show in development and in the Phase 3 presentation.
 * Input: none; this file only holds constant data. Each client lists its
 * dogs directly, so the seed can create a client and its dogs in one nested
 * write. Dates are yyyy-mm-dd strings and phones are typed the way staff
 * would enter them; the seed converts both to the stored formats. Output is
 * the SAMPLE_CLIENTS array. Some vaccination dates are deliberately close to
 * or past expiry so the "Expiring soon" and "Expired" badges can be shown.
 */

type SampleDog = {
  name: string;
  breed: string;
  birthDate: string;
  weightKg: number;
  coatType: string;
  temperament: string;
  allergies: string;
  vaccinationExpiry: string;
  preferredCut: string;
};

type SampleClient = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  address: string;
  preferredContact: "PHONE" | "EMAIL" | "TEXT";
  notes: string;
  dogs: SampleDog[];
};

export const SAMPLE_CLIENTS: SampleClient[] = [
  {
    firstName: "Sarah",
    lastName: "Thompson",
    phone: "403-555-0142",
    email: "sarah.thompson@example.com",
    address: "112 Elbow Dr SW, Calgary, AB",
    preferredContact: "TEXT",
    notes: "Prefers morning appointments. Usually books every 6 weeks.",
    dogs: [
      {
        name: "Bella",
        breed: "Golden Retriever",
        birthDate: "2021-04-12",
        weightKg: 29.5,
        coatType: "Double coat",
        temperament: "Friendly, gets anxious with the dryer",
        allergies: "Oatmeal shampoo",
        vaccinationExpiry: "2027-03-01",
        preferredCut: "Teddy trim, #4 blade on body",
      },
    ],
  },
  {
    firstName: "Marcus",
    lastName: "Lee",
    phone: "587-555-0198",
    email: "marcus.lee@example.com",
    address: "45 Kensington Rd NW, Calgary, AB",
    preferredContact: "EMAIL",
    notes: "",
    dogs: [
      {
        name: "Max",
        breed: "Miniature Schnauzer",
        birthDate: "2019-09-30",
        weightKg: 7.8,
        coatType: "Wiry",
        temperament: "Nips during nail trims, use muzzle",
        allergies: "",
        vaccinationExpiry: "2026-12-20",
        preferredCut: "Schnauzer cut, #10 blade",
      },
    ],
  },
  {
    firstName: "Priya",
    lastName: "Sharma",
    phone: "403-555-0177",
    email: "priya.sharma@example.com",
    address: "908 17 Ave SE, Calgary, AB",
    preferredContact: "PHONE",
    notes: "Two dogs, book them back to back.",
    dogs: [
      {
        name: "Luna",
        breed: "Shih Tzu",
        birthDate: "2022-01-05",
        weightKg: 5.2,
        coatType: "Long, silky",
        temperament: "Calm",
        allergies: "",
        vaccinationExpiry: "2027-06-15",
        preferredCut: "Puppy cut, #7 blade",
      },
      {
        name: "Milo",
        breed: "Cockapoo",
        birthDate: "2023-05-20",
        weightKg: 9.1,
        coatType: "Curly",
        temperament: "Very energetic, needs two people for bath",
        allergies: "Chicken (no treats with chicken)",
        vaccinationExpiry: "2026-11-20",
        preferredCut: "Lamb cut, longer on legs",
      },
    ],
  },
  {
    firstName: "Daniel",
    lastName: "Okafor",
    phone: "825-555-0121",
    email: "d.okafor@example.com",
    address: "3021 Bowness Rd NW, Calgary, AB",
    preferredContact: "TEXT",
    notes: "Pays by e-transfer.",
    dogs: [
      {
        name: "Rocky",
        breed: "Boxer",
        birthDate: "2020-11-02",
        weightKg: 31.0,
        coatType: "Short",
        temperament: "Friendly",
        allergies: "",
        vaccinationExpiry: "2027-01-22",
        preferredCut: "Bath and brush only",
      },
    ],
  },
  {
    firstName: "Emily",
    lastName: "Nguyen",
    phone: "403-555-0163",
    email: "emily.nguyen@example.com",
    address: "77 Mahogany Blvd SE, Calgary, AB",
    preferredContact: "EMAIL",
    notes: "",
    dogs: [],
  },
  {
    firstName: "Robert",
    lastName: "Gagnon",
    phone: "587-555-0110",
    email: "rgagnon@example.com",
    address: "1450 Centre St N, Calgary, AB",
    preferredContact: "PHONE",
    notes: "Hard of hearing; speak clearly on calls.",
    dogs: [
      {
        name: "Daisy",
        breed: "Bichon Frise",
        birthDate: "2018-03-14",
        weightKg: 6.4,
        coatType: "Curly",
        temperament: "Senior dog, sensitive hips",
        allergies: "",
        vaccinationExpiry: "2027-02-08",
        preferredCut: "Round head, #5 blade",
      },
    ],
  },
];
