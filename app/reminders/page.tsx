/*
 * File: app/reminders/page.tsx
 * Author: Jedidiah Belayneh (STAX OVERFLOWERS)
 * Edited by: Harderick Dhillon
 * Date: 2026-12-05
 * Description: Route for /reminders, where staff check the status of the automatic client
 * reminder emails. It takes no input of its own. It renders the
 * ReminderDashboard component, which loads every upcoming appointment's
 * reminder status from /api/reminders. While running locally (npm run dev)
 * it also shows the TestRemindersPanel developer tool for sending test
 * emails; on the live site NODE_ENV is "production", so that panel is hidden
 * and its API returns 404. The output is the reminders page.
 */
import { TestRemindersPanel } from "@/components/reminders/TestRemindersPanel";

// DEVELOPER TOOL switch: true only while running `npm run dev`.
// `next build` / the live site sets NODE_ENV to "production", so the test
// panel below disappears there (and its API route returns 404 as well).
import type { Metadata } from "next";
import { ReminderDashboard } from "@/components/reminders/ReminderDashboard";

export const metadata: Metadata = {
  title: "Reminders · Groomly",
};

// Developer tools are hidden on the production website.
const SHOW_DEV_TOOLS = process.env.NODE_ENV !== "production";

const Reminders = () => {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-6">
      {/* Main reminder dashboard */}
      <ReminderDashboard />

      {/* Email testing tools - development only */}
      {SHOW_DEV_TOOLS && <TestRemindersPanel />}
    </div>
  );
};

export default Reminders;