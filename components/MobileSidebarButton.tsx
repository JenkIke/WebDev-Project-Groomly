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
      className="fixed bottom-4 left-4 z-40 flex size-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg ring-4 ring-white/80 transition-transform active:scale-95 lg:hidden"
    >
      <Menu className="size-6" />
    </button>
  );
}
