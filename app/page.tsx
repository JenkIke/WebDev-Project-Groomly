/*
 * File: app/page.tsx
 * Author: Evgeny Kutepov
 * Edited by: Isaac Jenkins
 * Date: 2026-11-24
 * Description: Route for / (the Dashboard), the first page staff see after logging in. It
 * takes no input of its own. It renders the MonthCalender component, which
 * loads the salon's real appointments for the month on screen from
 * /api/appointments and shows them as coloured chips on each day. A Suspense
 * boundary shows a loading message while the calendar starts up. The output
 * is the month view, which gives staff today's and this week's bookings at a
 * glance.
 */
import { Suspense } from "react";
import MonthCalender from "@/components/MonthCalender";

const Home = () => {
  return (
    <div className="flex h-svh min-h-140 flex-col">
      <Suspense fallback={<p className="p-6">Loading calender...</p>}>
        <MonthCalender />
      </Suspense>
    </div>
  );
};

export default Home;
