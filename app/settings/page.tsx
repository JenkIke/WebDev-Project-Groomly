/*
 * File: app/settings/page.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Isaac Jenkins (owner-only, 2026-12-07)
 * Date: 2026-12-05
 * Description: Route for /settings, where the salon owner manages the
 * notification email, business phone and address, and the wording of the
 * client reminder email. These settings belong to the whole salon, so the
 * page is for the owner (ADMIN) only: OwnerOnly sends employees to the
 * dashboard. The page sets the browser tab title and renders the SettingsForm
 * component, which loads and saves the settings through /api/settings.
 * Keeping this file a small server component lets the interactive parts live
 * in a client component, like the clients page.
 */
import { Suspense } from "react";
import type { Metadata } from "next";
import { OwnerOnly } from "@/components/admin/OwnerOnly";
import { SettingsForm } from "@/components/settings/SettingsForm";

export const metadata: Metadata = {
  title: "Settings · Groomly",
};

export default function SettingsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">Loading...</p>}>
      <OwnerOnly>
        <SettingsForm />
      </OwnerOnly>
    </Suspense>
  );
}
