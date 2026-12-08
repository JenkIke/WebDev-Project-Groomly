/*
 * File: components/AppFrame.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Isaac Jenkins
 * Date: 2026-12-05
 * Description: Client side of the app layout. Inputs are whether someone is
 * signed in, whether they are the salon owner (from AppShell), the current URL
 * and the page content. Signed-out visitors and public pages such as
 * /unsubscribe get the page on its own. Everyone else gets the staff layout:
 * the sidebar (with the owner-only links when isAdmin is true), the floating
 * menu button on phones and the top header around the page. The output is the
 * framed page.
 */
"use client";

import { usePathname } from "next/navigation";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { AppHeader } from "@/components/AppHeader";
import { MobileSidebarButton } from "@/components/MobileSidebarButton";

/**
 * Pages meant for the PUBLIC (clients clicking a link in an email), not staff.
 * They never show the sidebar or header, even if the person opening them is
 * signed in as a groomer (e.g. a groomer testing the "Opt out" link in their
 * own browser). Add a path here if you make another public page.
 */
const PUBLIC_PAGES = ["/unsubscribe", "/cancel"];

/**
 * The staff layout: sidebar, floating menu button (phones) and top header
 * around the page. It's a client component because it needs usePathname()
 * to know which page is open; AppShell (server) decides if someone is signed in.
 */
export function AppFrame({
  signedIn,
  isAdmin,
  children,
}: {
  signedIn: boolean;
  isAdmin: boolean; // salon owner: show the owner-only links in the sidebar
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // Signed out, or a public page: just the page itself, no app around it
  if (!signedIn || PUBLIC_PAGES.includes(pathname)) return children;

  return (
    <SidebarProvider>
      <AppSidebar isAdmin={isAdmin} />
      <MobileSidebarButton />

      <SidebarInset className="min-w-0">
        <AppHeader />

        {/* Content of the selected page */}
        <main className="flex-1 min-w-0">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
