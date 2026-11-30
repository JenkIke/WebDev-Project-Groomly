/*
 * File: app/clients/[id]/page.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-11-29
 * Description: Route for /clients/[id], one client's profile page (Admin and
 * Staff access). Its input is the dynamic id segment of the URL, which Next.js
 * passes as a params promise. The promise is handed unresolved to the
 * ClientDetail client component, which unwraps it with use(); the Suspense
 * boundary shows a loading message until the id is available, which Next.js
 * requires because cacheComponents is enabled. Output is the client's contact
 * details, notes, dogs and the edit and delete controls.
 */
import { Suspense } from "react";
import type { Metadata } from "next";
import { ClientDetail } from "@/components/clients/ClientDetail";

export const metadata: Metadata = {
  title: "Client · Groomly",
};

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">Loading client...</p>}>
      <ClientDetail params={params} />
    </Suspense>
  );
}
