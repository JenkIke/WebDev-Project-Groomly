/*
 * File: components/SignOutButton.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Jedidiah Belayneh
 * Date: 2026-11-27
 * Description: The red "Sign out" button in the sidebar footer. It takes no input apart
 * from the click. It is a small form that posts to the signOutAction server
 * action (lib/auth/actions.ts), which ends the session and redirects to
 * /login. When the sidebar is collapsed to icons, only the log-out icon
 * shows and a tooltip gives the label. The output is a signed-out user on
 * the login page.
 */
import { LogOut } from "lucide-react";
import { signOutAction } from "@/lib/auth/actions";
import { SidebarMenuButton } from "@/components/ui/sidebar";

export function SignOutButton() {
  return (
    <form action={signOutAction}>
      <SidebarMenuButton
        type="submit"
        size="lg"
        tooltip="Sign out"
        aria-label="Sign out"
        className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:justify-center"
      >
        <LogOut className="size-5" />

        <span className="group-data-[collapsible=icon]:hidden">
          Sign out
        </span>
      </SidebarMenuButton>
    </form>
  );
}
