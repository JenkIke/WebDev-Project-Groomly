"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CalendarDays, Clock, Mail, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ReminderStatus = "Recorded" | "Scheduled" | "Pending" | "Overdue" | "No email";

type Reminder = {
    id: string;
    clientId: string;
    clientName: string;
    dogName: string;
    email?: string | null;
    services: string[];
    startTime: string;
    status: ReminderStatus;
    reminderSentAt?: string | null;
};

type ReminderResponse = {
    reminders: Reminder[];
    checkedAt: string;
};

function formatReminderDate(value: string) {
    return new Intl.DateTimeFormat("en-CA", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "America/Edmonton",
    }).format(new Date(value));
}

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

    // Load data from the authenticated API, never from the cron endpoint.
    useEffect(() => {
        const controller = new AbortController();
        async function load() {
            try {
                const response = await fetch("/api/reminders", { signal: controller.signal, cache: "no-store" });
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
    const count = (status: ReminderStatus) => reminders.filter((item) => item.status === status).length;
    const stats = [
        { label: "Total reminders", value: reminders.length, icon: Bell },
        { label: "Recorded", value: count("Recorded"), icon: Mail },
        { label: "Scheduled / pending", value: count("Scheduled") + count("Pending"), icon: Clock },
        { label: "Needs attention", value: count("No email") + count("Overdue"), icon: CalendarDays },
    ];
    const visible = reminders.filter((item) => {
        const matchesQuery = [item.clientName, item.dogName, item.email ?? "", ...item.services]
            .join(" ").toLowerCase().includes(query.trim().toLowerCase());
        return matchesQuery && (filter === "All" || item.status === filter);
    });

    return (
        <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-6" aria-busy={loading}>
            {/* Page heading and manual data refresh (does not send email). */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">Reminders</h1>
                    <p className="text-sm text-muted-foreground">Monitor client appointment reminders and scheduled notifications.</p>
                </div>
                <Button variant="outline" onClick={refresh} disabled={loading}>{loading ? "Loading…" : "Refresh"}</Button>
            </div>

            {/* Counts describe the complete loaded date range, not the search results. */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {stats.map((stat) => (
                    <div key={stat.label} className="rounded-lg border bg-card p-4">
                        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
                            <span>{stat.label}</span><stat.icon className="size-4 shrink-0 text-blue-600" />
                        </div>
                        <p className="mt-2 text-2xl font-bold">{data && !error ? stat.value : "—"}</p>
                    </div>
                ))}
            </div>

            {/* Informational settings: these do not control or verify the cron scheduler. */}
            <section className="rounded-lg border bg-card p-4">
                <h2 className="flex items-center gap-2 font-semibold"><Mail className="size-4 text-blue-600" /> Automatic email reminders</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-md bg-muted/50 p-3">
                        <p className="text-sm font-medium">Client appointment reminder</p>
                        <p className="text-sm text-muted-foreground">Eligible within 24 hours of the appointment.</p>
                    </div>
                    <div className="rounded-md bg-muted/50 p-3">
                        <p className="text-sm font-medium">Groomer daily schedule</p>
                        <p className="text-sm text-muted-foreground">Planned for 11:59 PM daily. Delivery history is not tracked here.</p>
                    </div>
                </div>
            </section>

            <section className="flex flex-col gap-3">
                <div>
                    <h2 className="text-lg font-semibold">Appointment reminders</h2>
                    <p className="text-sm text-muted-foreground">Booked appointments within the previous and next 30 days. All times are Calgary time.</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input type="search" aria-label="Search reminders" placeholder="Search client, dog, email or service" value={query} onChange={(event) => setQuery(event.target.value)} className="h-9 pl-8" />
                    </div>
                    <select aria-label="Filter reminder status" value={filter} onChange={(event) => setFilter(event.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm">
                        <option value="All">All statuses</option>
                        {Object.keys(statusStyles).map((status) => <option key={status}>{status}</option>)}
                    </select>
                </div>

                {error ? (
                    <div role="alert" className="rounded-lg border border-dashed p-8 text-center">
                        <p className="mb-3 font-medium">Could not load reminders.</p>
                        <Button variant="outline" onClick={refresh}>Try again</Button>
                    </div>
                ) : !data ? (
                    <p role="status" className="py-10 text-center text-muted-foreground">Loading reminders…</p>
                ) : visible.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-10 text-center">
                        <Bell className="mx-auto mb-3 size-8 text-muted-foreground" />
                        <p className="font-medium">{reminders.length ? "No matching reminders." : "No booked appointments in this date range."}</p>
                        <p className="text-sm text-muted-foreground">{reminders.length ? "Try another search or status." : "Reminders will appear when appointments are saved to the database."}</p>
                    </div>
                ) : (
                    <div className={`flex flex-col gap-2 ${loading ? "opacity-60" : ""}`}>
                        {/* Grid rows become stacked cards on narrow screens. */}
                        <div className="hidden grid-cols-[1.3fr_1fr_1.1fr_0.8fr] gap-3 rounded-t-lg border bg-muted/50 px-4 py-3 text-sm font-medium text-muted-foreground md:grid">
                            <span>Client / dog</span><span>Services</span><span>Appointment</span><span>Status</span>
                        </div>
                        <ul className="flex flex-col gap-2">
                            {visible.map((item) => (
                                <li key={item.id} className="grid gap-3 rounded-lg border bg-card p-4 text-sm md:grid-cols-[1.3fr_1fr_1.1fr_0.8fr]">
                                    <div className="min-w-0">
                                        <Link href={`/clients/${item.clientId}`} className="font-medium text-blue-600 hover:underline dark:text-blue-400">{item.clientName}</Link>
                                        <p>{item.dogName}</p>
                                        <p className="break-all text-xs text-muted-foreground">{item.email || "No email address"}</p>
                                    </div>
                                    <div><span className="mr-1 font-medium md:hidden">Services:</span>{item.services.join(", ") || "Grooming"}</div>
                                    <div><span className="mr-1 font-medium md:hidden">Appointment:</span>{formatReminderDate(item.startTime)}</div>
                                    <div>
                                        <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[item.status]}`}>{item.status}</span>
                                        {item.status === "Recorded" && item.reminderSentAt && <p className="mt-1 text-xs text-muted-foreground">{formatReminderDate(item.reminderSentAt)}</p>}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
                {data && !error && <p className="text-xs text-muted-foreground">Showing {visible.length} of {reminders.length} · Last checked {formatReminderDate(data.checkedAt)}</p>}
                <p className="text-xs text-muted-foreground">Recorded means the existing job marked the appointment as handled; it does not confirm email delivery. Pending means eligible for the automatic job. Overdue means an unmarked booked appointment has already started.</p>
            </section>
        </div>
    );
}
