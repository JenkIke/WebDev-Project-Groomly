/*
 * File: components/appointments/VisitNotes.tsx
 * Author: Evgeny Kutepov
 * Date: 2026-12-06
 * Description: The notes on one appointment, e.g. "Found lice behind the
 * ears". Lists the notes (who wrote them and when), with a box to add a new
 * one (POST /api/appointments/[id]/notes) and a delete button on each
 * (DELETE .../notes/[noteId]). Each note saves straight away, separate from
 * any other form it sits in. Used in the appointment panel on the calendar
 * and in the visit history on the client's page.
 */
"use client";

import { useState } from "react";
import { StickyNote, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { textareaClassName } from "@/components/clients/FormField";
import { ApiError, addVisitNote, deleteVisitNote } from "@/lib/api-client";
import { MAX_NOTE_LENGTH, type VisitNote } from "@/lib/booking";
import { cn } from "@/lib/utils";

/** "Dec 6, 2026, 3:15 p.m." in the browser's time zone. */
function formatNoteTime(iso: string): string {
  return new Date(iso).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
}

type VisitNotesProps = {
  appointmentId: string;
  notes: VisitNote[];
  onChange: (notes: VisitNote[]) => void;
  /** Smaller layout for the client's visit history list. */
  compact?: boolean;
};

export function VisitNotes({ appointmentId, notes, onChange, compact = false }: VisitNotesProps) {
  const [draft, setDraft] = useState("");
  const [isWriting, setIsWriting] = useState(!compact);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const inputId = `visit-note-${appointmentId}`;

  function reportError(err: unknown) {
    setError(err instanceof ApiError ? err.message : "Could not reach the server. Try again.");
  }

  async function handleAdd() {
    const body = draft.trim();
    if (!body || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      const note = await addVisitNote(appointmentId, body);
      onChange([...notes, note]);
      setDraft("");
      if (compact) setIsWriting(false);
    } catch (err) {
      reportError(err);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(noteId: string) {
    setDeletingId(noteId);
    setError(null);
    try {
      await deleteVisitNote(appointmentId, noteId);
      onChange(notes.filter((n) => n.id !== noteId));
    } catch (err) {
      reportError(err);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {!compact && (
        <label htmlFor={inputId} className="text-sm font-medium">
          Visit notes
        </label>
      )}

      {/* ---- Existing notes ---- */}
      {notes.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {notes.map((note) => (
            <li
              key={note.id}
              className="group flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-sm text-amber-950"
            >
              <StickyNote className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <div className="min-w-0 flex-1">
                <p className="wrap-break-word whitespace-pre-line">{note.body}</p>
                <p className="mt-0.5 text-xs text-amber-800/70">
                  {note.authorName}, {formatNoteTime(note.createdAt)}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Delete note"
                title="Delete note"
                disabled={deletingId !== null}
                onClick={() => handleDelete(note.id)}
                className="text-amber-800/60 opacity-60 group-hover:opacity-100 hover:text-destructive"
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {!compact && notes.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Anything worth remembering: lice, fleas, skin or ear problems, behaviour. Notes are kept in the client&apos;s
          visit history.
        </p>
      )}

      {/* ---- New note (a div, not a form: it may sit inside another form) ---- */}
      {isWriting ? (
        <div className="flex flex-col gap-2">
          <textarea
            id={inputId}
            rows={compact ? 2 : 3}
            value={draft}
            maxLength={MAX_NOTE_LENGTH}
            autoFocus={compact}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Ctrl+Enter (Cmd+Enter on Mac) saves the note
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="e.g. Found lice behind the ears, told the owner"
            aria-label={compact ? "New visit note" : undefined}
            className={cn(textareaClassName, "bg-background")}
          />
          <div className="flex justify-end gap-2">
            {compact && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsWriting(false);
                  setDraft("");
                }}
              >
                Cancel
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" disabled={!draft.trim() || isSaving} onClick={handleAdd}>
              <StickyNote /> {isSaving ? "Adding..." : "Add note"}
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="ghost" size="xs" className="w-fit" onClick={() => setIsWriting(true)}>
          <StickyNote /> Add note
        </Button>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
