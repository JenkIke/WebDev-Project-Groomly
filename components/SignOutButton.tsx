"use client";

import { LogOut } from "lucide-react";
import { signOutAction } from "@/lib/auth/actions";
import { SidebarMenuButton } from "@/components/ui/sidebar";

export function SignOutButton() {
  return (
    <form action={signOutAction} className="w-full">
      <SidebarMenuButton
        type="submit"
        tooltip="Sign out"
        aria-label="Sign out"
        className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300 group-data-[collapsible=icon]:justify-center"
      >
        <LogOut className="size-4 shrink-0" />

        <span className="group-data-[collapsible=icon]:hidden">
          Sign out
        </span>
      </SidebarMenuButton>
    </form>
  );
}
