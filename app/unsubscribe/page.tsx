/*
 * File: app/unsubscribe/page.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Public page a client reaches from the "Opt out of these
 * emails" link in a reminder email. No login is needed: the link's
 * ?c=<client id>&t=<signature> proves it's genuine (lib/unsubscribe.ts).
 * The page shows one of three things: "This link isn't valid" for a changed
 * or broken link; a confirm button ("Opt out") for a client who still gets
 * emails; or "You're opted out" with the groomer's phone number, for a
 * client who already opted out. Opting out doesn't happen just by opening
 * the page, because email apps and spam scanners open links automatically.
 *
 * It never shows the app's sidebar, even to a signed-in groomer: see
 * PUBLIC_PAGES in components/AppFrame.tsx.
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { PawPrint } from "lucide-react";
import { prisma } from "@/lib/db";
import { formatPhoneWithCode, telHref } from "@/lib/clients";
import { Button } from "@/components/ui/button";
import { verifiedClientId } from "@/lib/unsubscribe";
import { optOutAction } from "./actions";

export const metadata: Metadata = {
  title: "Email preferences · Groomly",
  robots: { index: false }, // keep personal opt-out pages out of Google
};

type PageProps = {
  searchParams: Promise<{ c?: string | string[]; t?: string | string[] }>;
};

/**
 * The card and logo draw straight away. Only the message inside waits for the
 * link (?c=...&t=...) and the database, inside <Suspense>, so the page appears
 * instantly with "Loading..." instead of a blank screen.
 */
export default function UnsubscribePage({ searchParams }: PageProps) {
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

/** Reads the link, looks up the client and picks which message to show. */
async function Message({ searchParams }: PageProps) {
  const { c, t } = await searchParams;
  const clientId = verifiedClientId(c, t);

  // Only the fields this page shows. Nothing private like notes or address.
  const client = clientId
    ? await prisma.client.findUnique({
        where: { id: clientId },
        select: {
          firstName: true,
          emailOptOut: true,
          owner: { select: { name: true, businessPhone: true, businessPhoneCountryCode: true } },
        },
      })
    : null;

  return !client ? (
    // ---- Changed, broken or very old link (or the client was deleted) ----
    <>
      <h1 className="mb-2 text-xl font-semibold">This link isn&apos;t valid</h1>
      <p className="text-muted-foreground">
        It may have been copied incompletely. Please use the link from your most recent reminder email,
        or contact your groomer directly.
      </p>
    </>
  ) : client.emailOptOut ? (
    // ---- Already opted out (including right after pressing the button) ----
    <>
      <h1 className="mb-2 text-xl font-semibold">You&apos;re opted out</h1>
      <p className="text-muted-foreground">
        You won&apos;t receive appointment reminder emails from {client.owner.name} anymore.
      </p>
      <p className="mt-4 text-sm text-muted-foreground">
        Changed your mind? Ask {client.owner.name} to turn reminder emails back on
        {client.owner.businessPhone ? (
          <>
            {" "}by calling{" "}
            <a href={telHref(client.owner.businessPhoneCountryCode, client.owner.businessPhone)} className="text-blue-700 underline">
              {formatPhoneWithCode(client.owner.businessPhoneCountryCode, client.owner.businessPhone)}
            </a>
          </>
        ) : null}
        .
      </p>
    </>
  ) : (
    // ---- Still opted in: ask to confirm ----
    <>
      <h1 className="mb-2 text-xl font-semibold">Stop reminder emails?</h1>
      <p className="text-muted-foreground">
        Hi {client.firstName}, press the button below to stop getting appointment reminder emails from{" "}
        {client.owner.name}. Your appointments won&apos;t change.
      </p>
      {/* The id and signature travel as hidden fields; the server
          action checks the signature again before changing anything. */}
      <form action={optOutAction} className="mt-6">
        <input type="hidden" name="c" value={clientId!} />
        <input type="hidden" name="t" value={String(t)} />
        {/* h-11 and full width: an easy target on a phone or tablet */}
        <Button type="submit" size="lg" className="h-11 w-full">
          Opt out of reminder emails
        </Button>
      </form>
    </>
  );
}
