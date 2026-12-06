import { TestRemindersPanel } from "@/components/reminders/TestRemindersPanel";

// DEVELOPER TOOL switch: true only while running `npm run dev`.
// `next build` / the live site sets NODE_ENV to "production", so the test
// panel below disappears there (and its API route returns 404 as well).
const SHOW_DEV_TOOLS = process.env.NODE_ENV !== "production";

const Reminders = () => {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 md:p-6">
      <h1 className="text-2xl font-bold">Reminders</h1>

      {/* Testing: send a sample reminder email to chosen clients (dev only) */}
      {SHOW_DEV_TOOLS && <TestRemindersPanel />}
    </div>
  );
};

export default Reminders;
