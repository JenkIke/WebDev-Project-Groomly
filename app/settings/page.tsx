/*
 * File: app/settings/page.tsx
 * Author: dep (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Route for /settings, where each groomer manages their own
 * notification email, business phone and address, and the wording of the
 * client reminder email. The page sets the browser tab title and renders the
 * SettingsForm component, which loads and saves the settings through
 * /api/settings. Keeping this file a small server component lets the
 * interactive parts live in a client component, like the clients page.
 */
import type { Metadata } from "next";
import { SettingsForm } from "@/components/settings/SettingsForm";

export const metadata: Metadata = {
  title: "Settings · Groomly",
};

export default function SettingsPage() {
  return <SettingsForm />;
}
