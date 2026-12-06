"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CalendarDays, Clock, Search, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  formatReminderDate,
  type ReminderStatus,
  type ReminderResponse,
} from "@/lib/reminders";

const statusStyles: Record<ReminderStatus, string> = {
  Recorded: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  Scheduled: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  Pending: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  Overdue: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  "No email": "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
};

export function ReminderDashboard() {
  const router = useRouter();
  const [data, setData] = useState<ReminderResponse | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch("/api/reminders", {
          signal: controller.signal,
          cache: "no-store",
        });

        if (controller.signal.aborted) return;

        if (response.status === 401) {
          setData(null);
          router.replace("/login");
          return;
        }

        if (!response.ok) throw new Error("Reminder request failed");

        const result: ReminderResponse = await response.json();

        if (!controller.signal.aborted) {
          setData(result);
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [reload, router]);

  function refresh() {
    setLoading(true);
    setError(false);
    setReload((value) => value + 1);
  }

  const reminders = data?.reminders ?? [];

  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const todayCount = reminders.filter((item) => {
    const date = new Date(item.startTime);
    return date.toDateString() === now.toDateString();
  }).length;

  const next24HoursCount = reminders.filter((item) => {
    const date = new Date(item.startTime);
    return date > now && date <= in24Hours;
  }).length;

  const needsAttentionCount = reminders.filter(
    (item) => item.status === "Overdue" || item.status === "No email"
  ).length;

  const summaryCards = [
    { label: "Today", value: todayCount, icon: CalendarDays },
    { label: "Next 24 hours", value: next24HoursCount, icon: Clock },
    { label: "Needs attention", value: needsAttentionCount, icon: AlertCircle },
  ];

  const visible = reminders.filter((item) => {
    const matchesQuery = [item.clientName, item.dogName, item.email ?? "", ...item.services]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase());

    return matchesQuery && (filter === "All" || item.status === filter);
  });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-6" aria-busy={loading}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Reminders</h1>
          <p className="text-sm text-muted-foreground">
            Upcoming appointments and reminder status for your grooming schedule.
          </p>
        </div>

        <Button variant="outline" onClick={refresh} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </Button>
      </div>

      {/* Simplified summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {summaryCards.map((card) => (
          <div key={card.label} className="rounded-lg border bg-card p-4">
            <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>{card.label}</span>
              <card.icon className="size-4 shrink-0 text-blue-600" />
            </div>
            <p className="mt-2 text-2xl font-bold">{data && !error ? card.value : "—"}</p>
          </div>
        ))}
      </div>

      {/* Appointment reminders */}
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">Appointment reminders</h2>
          <p className="text-sm text-muted-foreground">
            Booked appointments within the previous and next 30 days. All times are Calgary time.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Appointments become eligible within 24 hours of the appointment.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Search reminders"
              placeholder="Search client, dog, email or service"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-9 pl-8"
            />
          </div>

          <select
            aria-label="Filter reminder status"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
          >
            <option value="All">All statuses</option>
            {Object.keys(statusStyles).map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </div>

        {error ? (
          <div role="alert" className="rounded-lg border border-dashed p-8 text-center">
            <p className="mb-3 font-medium">Could not load reminders.</p>
            <Button variant="outline" onClick={refresh}>
              Try again
            </Button>
          </div>
        ) : !data ? (
          <p role="status" className="py-10 text-center text-muted-foreground">
            Loading reminders…
          </p>
        ) : visible.length === 0 ? (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <Bell className="mx-auto mb-3 size-8 text-muted-foreground" />
            <p className="font-medium">
              {reminders.length ? "No matching reminders." : "No booked appointments in this date range."}
            </p>
            <p className="text-sm text-muted-foreground">
              {reminders.length
                ? "Try another search or status."
                : "Reminders will appear when appointments are saved to the database."}
            </p>
          </div>
        ) : (
          <div className={`flex flex-col gap-2 ${loading ? "opacity-60" : ""}`}>
            <div className="hidden grid-cols-[1.3fr_1fr_1.1fr_0.8fr] gap-3 rounded-t-lg border bg-muted/50 px-4 py-3 text-sm font-medium text-muted-foreground md:grid">
              <span>Client / dog</span>
              <span>Services</span>
              <span>Appointment</span>
              <span>Status</span>
            </div>

            <ul className="flex flex-col gap-2">
              {visible.map((item) => (
                <li
                  key={item.id}
                  className="grid gap-3 rounded-lg border bg-card p-4 text-sm md:grid-cols-[1.3fr_1fr_1.1fr_0.8fr]"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/clients/${item.clientId}`}
                      className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {item.clientName}
                    </Link>
                    <p>{item.dogName}</p>
                    <p className="break-all text-xs text-muted-foreground">
                      {item.email || "No email address"}
                    </p>
                  </div>

                  <div>
                    <span className="mr-1 font-medium md:hidden">Services:</span>
                    {item.services.join(", ") || "Grooming"}
                  </div>

                  <div>
                    <span className="mr-1 font-medium md:hidden">Appointment:</span>
                    {formatReminderDate(item.startTime)}
                  </div>

                  <div>
                    <span
                      className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[item.status]}`}
                    >
                      {item.status}
                    </span>
                    {item.status === "Recorded" && item.reminderSentAt && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatReminderDate(item.reminderSentAt)}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {data && !error && (
          <p className="text-xs text-muted-foreground">
            Showing {visible.length} of {reminders.length} · Last checked {formatReminderDate(data.checkedAt)}
          </p>
        )}

        <p className="text-xs text-muted-foreground">
          Recorded means the system marked the appointment as handled. Pending means it is eligible for the automatic reminder job. Overdue means a booked appointment has already started.
        </p>
      </section>
    </div>
  );
}