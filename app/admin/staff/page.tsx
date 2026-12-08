/*
 * File: app/admin/staff/page.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: Route for /admin/staff, the staff accounts page from the
 * Groomly architecture (Admin only). The page takes no input of its own. It
 * sets the browser tab title, checks on the server that the visitor is the
 * salon owner (OwnerOnly sends employees to the dashboard), and then renders
 * the StaffManager component, which adds, edits and turns off employee
 * log-ins through /api/users. Output is the staff list page, shown only to the
 * owner; the Suspense boundary is required because the role check reads the session.
 */
import { Suspense } from "react";
import type { Metadata } from "next";
import { OwnerOnly } from "@/components/admin/OwnerOnly";
import { StaffManager } from "@/components/admin/StaffManager";

export const metadata: Metadata = {
  title: "Staff · Groomly",
};

export default function StaffPage() {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">Loading...</p>}>
      <OwnerOnly>
        <StaffManager />
      </OwnerOnly>
    </Suspense>
  );
}
