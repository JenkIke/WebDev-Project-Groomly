/*
 * File: components/AppHeader.tsx
 * Author: Evgeny Kutepov
 * Edited by: Harderick Dhillon
 * Date: 2026-12-05
 * Description: The bar across the top of every signed-in page. Inputs are the current URL
 * and the sidebar's state (open, collapsed to icons, or hidden on phones).
 * The calendar pages (/ and /appointments) draw their own header, so it
 * renders nothing there. Elsewhere, when the sidebar is closed it shows the
 * Groomly name (and on phones the paw logo too) so the brand is always on
 * screen. The output is the header bar, or nothing.
 */
"use client";

import { usePathname } from "next/navigation";
import { PawPrint } from "lucide-react";
import { useSidebar } from "@/components/ui/sidebar";

// Pages that draw their own header (the full-height calendar pages)
const PAGES_WITH_OWN_HEADER = ["/", "/appointments"];

/**
 * The bar across the top of every page. When the sidebar is closed, the
 * "Groomly / Management System" brand moves up here so it's always on screen:
 * - tablet, or computer with the sidebar collapsed to icons: the sidebar
 *   still shows the paw logo, so only the words are added here
 * - phone (under 768px), sidebar hidden: logo and words
 * When the sidebar is open it already shows the brand, so the bar stays empty.
 */
export function AppHeader() {
  const pathname = usePathname();
  // isMobile = phone, screen under 768px (hooks/use-mobile.ts).
  // state = "expanded" or "collapsed" (the desktop sidebar).
  const { isMobile, state } = useSidebar();

  if (PAGES_WITH_OWN_HEADER.includes(pathname)) return null;

  const sidebarClosed = isMobile || state === "collapsed";

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
      {sidebarClosed && (
        <>
          {/* Same blue paw logo as the sidebar, only needed when the sidebar is fully hidden */}
          {isMobile && (
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
              <PawPrint className="size-5" />
            </div>
          )}
          {/* Same text styles as the sidebar brand */}
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="text-lg font-bold">Groomly</span>
            <span className="text-xs text-muted-foreground">Management System</span>
          </div>
        </>
      )}
    </header>
  );
}
