"use client";

import { usePathname } from "next/navigation";

const PAGES_WITH_OWN_HEADER = ["/"];

export function AppHeader() {
  const pathname = usePathname();
  if (PAGES_WITH_OWN_HEADER.includes(pathname)) return null;

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
      <span className="text-sm font-medium text-muted-foreground">Groomly</span>
    </header>
  );
}
