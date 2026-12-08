/*
 * File: components/reminders/TestRemindersPanel.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: DEVELOPER TOOL, for testing the client reminder email. Shown
 * on the Reminders page only while running `npm run dev` (never on the live
 * site). Pick up to 10 of your clients and click "Send test reminder": each
 * gets the real reminder email with a made-up appointment (tomorrow at 2 PM),
 * your Settings page wording, and "[Test]" in the subject. The work is done by
 * POST /api/dev/test-reminders, which also blocks itself in production.
 *
 * Clients with no email, or who opted out, can't be ticked: the real
 * reminders skip them too, so the test does the same.
 *
 * IMPORTANT: Only tick clients whose email is yours (or a teammate's who
 * agreed). These are real emails to real inboxes.
 *
 * How to test:
 *   1. Add a client with your own email (Clients > Add client).
 *   2. Open /reminders, search for them, tick the box.
 *   3. Click "Send test reminder" and check that inbox (and spam).
 *   4. Try the "Opt out" link at the bottom of the email: the client page
 *      should then show "Opted out", and this list can't tick them anymore.
 */
"use client";

import { useEffect, useState } from "react";
import { FlaskConical, Search, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, listClients, sendTestReminders, type TestRemindersResult } from "@/lib/api-client";
import { clientSortName, type ClientSummary } from "@/lib/clients";

const MAX_SELECTED = 10; // same limit as the API

export function TestRemindersPanel() {
  // ---- Client list (first 25 matches of the search, like the Clients page) ----
  const [query, setQuery] = useState("");
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [loadError, setLoadError] = useState(false);

  // ---- Selection and sending ----
  // A Set holds each picked client id once; a new Set is made on every change
  // so React notices it changed.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isSending, setIsSending] = useState(false);
  const [result, setResult] = useState<TestRemindersResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Search as you type. The 300ms wait means we don't call the API on every
  // key press, only once the typing pauses.
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      listClients(query, 1, controller.signal)
        .then((page) => {
          setClients(page.clients);
          setLoadError(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) setLoadError(true);
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  /** Why a client can't get a reminder, or null if they can. */
  function blockedReason(client: ClientSummary): string | null {
    if (!client.email) return "No email";
    if (client.emailOptOut) return "Opted out";
    return null;
  }

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else if (next.size < MAX_SELECTED) next.add(id);
      return next;
    });
  }

  async function handleSend() {
    setError(null);
    setResult(null);
    setIsSending(true);
    try {
      setResult(await sendTestReminders([...selected]));
      setSelected(new Set()); // clear the ticks so a second click doesn't resend
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send. Is npm run dev still running?");
    } finally {
      setIsSending(false);
    }
  }

  return (
    // Dashed amber border + "Developer tool" badge: clearly not a normal feature
    <Card className="border-2 border-dashed border-amber-300 bg-amber-50/40">
      <CardHeader>
        <span className="mb-1 w-fit rounded-full bg-amber-200 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-amber-900 uppercase">
          Developer tool: testing only
        </span>
        <CardTitle className="flex items-center gap-2">
          <FlaskConical className="size-4 text-amber-700" /> Test reminder emails to clients
        </CardTitle>
        <CardDescription>
          Sends the real client reminder email with a made-up appointment (tomorrow at 2 PM) to the clients you
          pick. Uses your Settings page wording; the subject starts with [Test]. Only shows in{" "}
          <code>npm run dev</code>, never on the live site. Only pick clients whose email is yours.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search clients by name, phone or email"
            aria-label="Search clients"
            className="h-10 bg-white pl-9"
          />
        </div>

        {loadError && <p className="text-sm text-destructive">Couldn&apos;t load clients.</p>}

        {/* Client checklist. Each row is a <label>, so tapping anywhere on it
            ticks the box (easy on a tablet). */}
        <ul className="flex max-h-80 flex-col divide-y overflow-y-auto rounded-lg border bg-white">
          {clients.length === 0 && !loadError && (
            <li className="p-3 text-sm text-muted-foreground">No clients found.</li>
          )}
          {clients.map((client) => {
            const reason = blockedReason(client);
            const checked = selected.has(client.id);
            const full = !checked && selected.size >= MAX_SELECTED;
            return (
              <li key={client.id}>
                <label
                  className={`flex min-h-12 items-center gap-3 px-3 py-2 text-sm ${
                    reason || full ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-blue-50/50"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-blue-600"
                    checked={checked}
                    disabled={Boolean(reason) || full}
                    onChange={() => toggle(client.id)}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">{clientSortName(client)}</span>
                    <span className="truncate text-xs text-muted-foreground">{client.email || "No email"}</span>
                  </span>
                  {reason && (
                    <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                      {reason}
                    </span>
                  )}
                </label>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={handleSend} disabled={isSending || selected.size === 0} className="h-10">
            <Send className="size-4" />
            {isSending
              ? "Sending..."
              : `Send test reminder${selected.size === 1 ? "" : "s"} (${selected.size})`}
          </Button>
          <span className="text-xs text-muted-foreground">Up to {MAX_SELECTED} at a time.</span>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        {/* What happened to each client */}
        {result && (
          <div role="status" className="flex flex-col gap-1 rounded-lg border bg-white px-3 py-2 text-sm">
            {result.sent.length > 0 && (
              <p className="text-green-800">Sent to: {result.sent.join(", ")}. Check those inboxes (and spam).</p>
            )}
            {result.skipped.map((s) => (
              <p key={s.name} className="text-muted-foreground">
                Skipped {s.name}: {s.reason}
              </p>
            ))}
            {result.failed.length > 0 && (
              <p className="text-destructive">
                Failed: {result.failed.join(", ")}. See the npm run dev terminal for the Gmail error.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
