/*
 * File: app/admin/services/page.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: Route for /admin/services, the service price list from the
 * Groomly architecture (Admin only). The page takes no input of its own. It
 * sets the browser tab title, checks on the server that the visitor is the
 * salon owner (OwnerOnly sends employees to the dashboard), and then renders
 * the ServiceManager component, which loads and saves the price list through
 * /api/services. Output is the price list page, shown only to the owner; the
 * Suspense boundary is required because the role check reads the session.
 */
import { Suspense } from "react";
import type { Metadata } from "next";
import { OwnerOnly } from "@/components/admin/OwnerOnly";
import { ServiceManager } from "@/components/admin/ServiceManager";

export const metadata: Metadata = {
  title: "Services · Groomly",
};

export default function ServicesPage() {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">Loading...</p>}>
      <OwnerOnly>
        <ServiceManager />
      </OwnerOnly>
    </Suspense>
  );
}
