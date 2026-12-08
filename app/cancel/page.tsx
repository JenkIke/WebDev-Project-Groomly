/*
 * File: app/cancel/page.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: Public page a client reaches from the "Cancel this
 * appointment" link in a reminder email. No login is needed: the link's
 * ?a=<appointment id>&t=<signature> proves it's genuine (lib/cancel.ts).
 * The page shows one of four things:
 *   - "This link isn't valid": the link was changed or cut short
 *   - the appointment details and a "Yes, cancel" button: it's still booked
 *   - "Appointment cancelled": after the button, or if staff cancelled it
 *   - "Can't be cancelled online": it already happened, or was completed
 * Opening the page never cancels anything by itself, because email apps and
 * spam scanners open links automatically; only the button does.
 *
 * It never shows the app's sidebar, even to a signed-in groomer: see
 * PUBLIC_PAGES in components/AppFrame.tsx. auth.config.ts lets signed-out
 * visitors in.
 *
 * How to test: see "Testing the cancel link" in the README.
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { PawPrint } from "lucide-react";
import { formatPhoneWithCode, telHref } from "@/lib/clients";
import { formatTime } from "@/lib/email-templates";
import { Button } from "@/components/ui/button";
import { canCancelOnline, findAppointmentForCancel, verifiedAppointmentId } from "@/lib/cancel";
import { cancelAppointmentAction } from "./actions";

export const metadata: Metadata = {
  title: "Cancel appointment · Groomly",
  robots: { index: false }, // keep personal links out of Google
};

type PageProps = {
  searchParams: Promise<{ a?: string | string[]; t?: string | string[] }>;
};

/**
 * The card and logo draw straight away; only the message waits for the link
 * and the database, inside <Suspense> (same layout as /unsubscribe).
 */
export default function CancelPage({ searchParams }: PageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-md rounded-xl border bg-white p-6 shadow-sm md:p-8">
        {/* Same logo as the sidebar and the emails */}
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-blue-600 text-white">
            <PawPrint className="size-6" />
          </div>
          <span className="text-xl font-bold">Groomly</span>
        </div>

        <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
          <Message searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

/** "Ask Alex (403-555-0123)" style contact line, with a tap-to-call link when there's a phone. */
function CallGroomer({ owner }: { owner: { name: string; businessPhone: string | null; businessPhoneCountryCode: string } }) {
  if (!owner.businessPhone) return <>contact {owner.name} directly</>;
  return (
    <>
      call {owner.name} at{" "}
      <a href={telHref(owner.businessPhoneCountryCode, owner.businessPhone)} className="text-blue-700 underline">
        {formatPhoneWithCode(owner.businessPhoneCountryCode, owner.businessPhone)}
      </a>
    </>
  );
}

/** Reads the link, looks up the appointment and picks which message to show. */
async function Message({ searchParams }: PageProps) {
  const { a, t } = await searchParams;
  const appointmentId = verifiedAppointmentId(a, t);
  const appt = appointmentId ? await findAppointmentForCancel(appointmentId) : null;

  // ---- Changed or broken link (or the appointment was deleted) ----
  if (!appt) {
    return (
      <>
        <h1 className="mb-2 text-xl font-semibold">This link isn&apos;t valid</h1>
        <p className="text-muted-foreground">
          It may have been copied incompletely. Please use the link from your most recent reminder email, or
          contact your groomer directly.
        </p>
      </>
    );
  }

  const dog = appt.dog.name;
  const when = formatTime(appt.startTime); // in Calgary time, like the email
  // "...at 3:00 p.m." already ends with a period, so don't add a second one
  const whenEnd = when.endsWith(".") ? when : `${when}.`;
  const services = appt.services.map((s) => s.service.name).join(", ") || "Grooming";

  // ---- Already cancelled: by the client (this link) or by the salon ----
  if (appt.status === "CANCELLED") {
    return (
      <>
        <h1 className="mb-2 text-xl font-semibold">Appointment cancelled</h1>
        <p className="text-muted-foreground">
          {appt.cancelledByClient
            ? `You cancelled ${dog}'s appointment on ${whenEnd} ${appt.owner.name} has been told.`
            : `${appt.owner.name} cancelled ${dog}'s appointment on ${whenEnd}`}
        </p>
        <p className="mt-4 text-sm text-muted-foreground">
          Want to book another time? Please <CallGroomer owner={appt.owner} />.
        </p>
      </>
    );
  }

  // ---- Finished, no-show, or the time has passed ----
  if (!canCancelOnline(appt)) {
    return (
      <>
        <h1 className="mb-2 text-xl font-semibold">This appointment can&apos;t be cancelled online</h1>
        <p className="text-muted-foreground">
          {dog}&apos;s appointment on {when} has already started or finished.
        </p>
        <p className="mt-4 text-sm text-muted-foreground">
          Questions? Please <CallGroomer owner={appt.owner} />.
        </p>
      </>
    );
  }

  // ---- Still booked: show the details and ask to confirm ----
  return (
    <>
      <h1 className="mb-2 text-xl font-semibold">Cancel {dog}&apos;s appointment?</h1>
      <p className="text-muted-foreground">
        Hi {appt.dog.client.firstName}, this cancels the appointment below. {appt.owner.name} will be told right
        away.
      </p>

      {/* The appointment, so they can check it's the right one */}
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-gray-50 p-3 text-sm">
        <dt className="text-muted-foreground">When</dt>
        <dd className="font-medium">{when}</dd>
        <dt className="text-muted-foreground">Services</dt>
        <dd className="font-medium">{services}</dd>
        <dt className="text-muted-foreground">Groomer</dt>
        <dd className="font-medium">{appt.owner.name}</dd>
      </dl>

      {/* The id and signature travel as hidden fields; the server action
          checks the signature again before changing anything. */}
      <form action={cancelAppointmentAction} className="mt-6 flex flex-col gap-3">
        <input type="hidden" name="a" value={appointmentId!} />
        <input type="hidden" name="t" value={String(t)} />
        {/* h-11 and full width: an easy target on a phone or tablet */}
        <Button type="submit" size="lg" variant="destructive" className="h-11 w-full">
          Yes, cancel this appointment
        </Button>
      </form>
      <p className="mt-3 text-center text-sm text-muted-foreground">
        Want to keep it? Just close this page. To change the time instead, <CallGroomer owner={appt.owner} />.
      </p>
    </>
  );
}
