import type { Metadata } from "next";
import { ReminderDashboard } from "../../components/reminders/ReminderDashboard";

export const metadata: Metadata = { title: "Reminders · Groomly" };

export default function RemindersPage() {
  return <ReminderDashboard />;
}
