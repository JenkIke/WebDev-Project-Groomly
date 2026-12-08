/*
 * File: components/MobileSidebarButton.tsx
 * Author: Evgeny Kutepov
 * Edited by: Harderick Dhillon
 * Date: 2026-12-05
 * Description: The round blue menu button in the bottom-left corner on phones. Its input
 * is the sidebar state from useSidebar(). On screens under 768px, while the
 * sidebar is hidden, it shows a floating button; tapping it opens the
 * sidebar. On tablets and computers, or while the sidebar is already open,
 * it renders nothing. The output is the button, sized to be easy to tap.
 */
"use client";

import { Menu } from "lucide-react";
import { useSidebar } from "@/components/ui/sidebar";

export function MobileSidebarButton() {
  const { isMobile, openMobile, setOpenMobile } = useSidebar();
  if (!isMobile || openMobile) return null;

  return (
    <button
      type="button"
      onClick={() => setOpenMobile(true)}
      aria-label="Open menu"
      className="fixed bottom-4 left-4 z-40 flex size-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg ring-4 ring-white/80 transition-transform active:scale-95 md:hidden"
    >
      <Menu className="size-6" />
    </button>
  );
}
