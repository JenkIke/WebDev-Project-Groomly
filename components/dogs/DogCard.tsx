/*
 * File: components/dogs/DogCard.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Card that summarizes one dog on its owner's client page.
 * Inputs are the dog record plus onEdit and async onDelete callbacks from the
 * parent. The card shows the breed, age and weight, highlights temperament
 * warnings and allergies so staff see them before handling the dog, and
 * labels the vaccination date as up to date, expiring soon or expired. Edit
 * opens the parent's dog form; Delete asks for confirmation first and shows
 * the server's message if the dog can't be deleted (e.g. it has
 * appointments). Output is the rendered card.
 */
"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import { dogAge, formatDate, vaccinationStatus, type Dog, type VaccinationStatus } from "@/lib/clients";

const VACCINATION_BADGE: Record<VaccinationStatus, { label: string; className: string }> = {
  expired: { label: "Expired", className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  expiring: { label: "Expiring soon", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  ok: { label: "Up to date", className: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" },
  unknown: { label: "Unknown", className: "bg-muted text-muted-foreground" },
};

type DogCardProps = {
  dog: Dog;
  onEdit: () => void;
  onDelete: () => Promise<void>;
};

export function DogCard({ dog, onEdit, onDelete }: DogCardProps) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const badge = VACCINATION_BADGE[vaccinationStatus(dog.vaccinationExpiry)];
  const details = [dog.breed, dogAge(dog.birthDate), dog.weightKg === null ? null : `${dog.weightKg} kg`]
    .filter(Boolean)
    .join(" · ");

  async function handleDelete() {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(); // on success the parent removes this card
    } catch (error) {
      setDeleteError(error instanceof ApiError ? error.message : "Could not delete. Please try again.");
      setIsDeleting(false);
    }
  }

  return (
    <article className="flex flex-col gap-3 rounded-lg border p-4">
      {/* ---- Header: name and actions ---- */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold">{dog.name}</h3>
          <p className="text-sm text-muted-foreground">{details}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Edit ${dog.name}`}>
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setIsConfirmingDelete(true)}
            aria-label={`Delete ${dog.name}`}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      {/* ---- Delete confirmation ---- */}
      {isConfirmingDelete && (
        <div role="alert" className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
          <p>
            Delete <strong>{dog.name}</strong>? This cannot be undone.
          </p>
          {deleteError && <p className="text-destructive">{deleteError}</p>}
          <div className="flex gap-2">
            <Button
              size="sm"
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
              size="sm"
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Yes, delete"}
            </Button>
          </div>
        </div>
      )}

      {/* ---- Warnings staff must see before handling the dog ---- */}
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

      {/* ---- Details ---- */}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Coat</dt>
        <dd>{dog.coatType || "—"}</dd>
        <dt className="text-muted-foreground">Preferred cut</dt>
        <dd>{dog.preferredCut || "—"}</dd>
        <dt className="text-muted-foreground">Vaccination</dt>
        <dd className="flex flex-wrap items-center gap-2">
          {formatDate(dog.vaccinationExpiry)}
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}>{badge.label}</span>
        </dd>
      </dl>
    </article>
  );
}
