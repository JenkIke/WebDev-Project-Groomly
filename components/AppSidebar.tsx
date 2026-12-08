/*
 * File: components/AppSidebar.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Jedidiah Belayneh, Evgeny Kutepov, Isaac Jenkins
 * Date: 2026-11-27
 * Description: The left navigation sidebar shown on every signed-in page.
 * Inputs are whether the user is the salon owner (isAdmin), the current URL
 * and the screen width. It draws the Groomly logo, the main menu links, an
 * "Owner" group (Services and Staff) and the Settings link only for the owner,
 * then Sign out and the collapse button. The link for the open page is
 * highlighted. On load it starts hidden on phones, collapsed to icons on
 * tablets and fully open on computers, and closes itself on phones after a
 * link is tapped. The output is the rendered sidebar.
 */
"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  LayoutDashboard,
  PawPrint,
  Users,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Tag,
  UserCog,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

// Main navigation links for the Groomly dashboard
const menuItems = [
  {
    title: "Dashboard",
    url: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Appointments",
    url: "/appointments",
    icon: CalendarDays,
  },
  {
    title: "Clients",
    url: "/clients",
    icon: Users,
  },
  {
    title: "Reminders",
    url: "/reminders",
    icon: Bell,
  },
];

// Owner-only (ADMIN) links. Employees never see them, and the pages and APIs
// behind them refuse employees anyway (proxy.ts, OwnerOnly, requireAdmin).
const ownerItems = [
  {
    title: "Services",
    url: "/admin/services",
    icon: Tag,
  },
  {
    title: "Staff",
    url: "/admin/staff",
    icon: UserCog,
  },
];

// Links pinned to the bottom of the sidebar, above "Collapse sidebar" (owner only)
const footerItems = [
  {
    title: "Settings",
    url: "/settings",
    icon: Settings,
  },
];

type NavItem = (typeof menuItems)[number];

// Reads the current URL to highlight the active link. usePathname() must sit
// inside <Suspense> (cacheComponents), so it lives in its own component.
// `items` says which list to draw: menuItems (top) or footerItems (bottom).
function ActiveNavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return <NavLinks items={items} pathname={pathname} />;
}

// The menu links. While the URL is not known yet, pathname is null and no
// link is highlighted, so the sidebar still renders straight away.
function NavLinks({ items, pathname }: { items: NavItem[]; pathname: string | null }) {
  // Used below to close the sidebar on phones after a link is tapped
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarMenu>
      {items.map((item) => {
        const isActive =
          pathname !== null &&
          (item.url === "/"
            ? pathname === "/"
            : pathname === item.url || pathname.startsWith(item.url + "/"));

        return (
          <SidebarMenuItem key={item.title}>
            <Link href={item.url} onClick={() => setOpenMobile(false)}>
              <SidebarMenuButton
                isActive={isActive}
                tooltip={item.title}
                // data-active: (not data-[active=true]:) because the sidebar
                // marks the current page with an empty data-active="" attribute
                className="hover:bg-blue-50 hover:text-blue-700 data-active:bg-blue-100 data-active:text-blue-700"
              >
                <item.icon className="size-4" />
                <span>{item.title}</span>
              </SidebarMenuButton>
            </Link>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

// Screens this wide or wider (Tailwind's xl) count as a computer.
const COMPUTER_QUERY = "(min-width: 1280px)";

export function AppSidebar({ isAdmin }: { isAdmin: boolean }) {
  // Used by the logo (router) and the collapse button in the footer
  const router = useRouter();
  const { isMobile, state, toggleSidebar, setOpen } = useSidebar();
  const collapsed = !isMobile && state === "collapsed";

  // How the sidebar starts, by screen size:
  //   phone (under 768px)        -> hidden, opened with the round blue menu button
  //   tablet (768px to 1279px)   -> collapsed to icons
  //   computer (1280px and up)   -> fully open
  // matchMedia checks the screen width; the "change" listener re-runs this
  // when the width crosses 1280px (e.g. turning a tablet sideways or resizing
  // the window). The user can still open or collapse it with the button.
  useEffect(() => {
    const computer = window.matchMedia(COMPUTER_QUERY);
    const apply = () => setOpen(computer.matches);
    apply();
    computer.addEventListener("change", apply);
    return () => computer.removeEventListener("change", apply);
    // Only run once on load: setOpen changes every time the sidebar opens or
    // closes, and re-running then would undo the user's own click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Sidebar collapsible="icon">

      {/* Groomly logo and application name */}
      <SidebarHeader className="border-b border-sidebar-border p-3 group-data-[collapsible=icon]:p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Groomly"
              onClick={() => router.push("/")}
              className="h-12 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-0!"
            >
              <div className="flex items-center gap-3">
                {/* Logo stays visible when collapsed */}
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                  <PawPrint className="size-5" />
                </div>

                {/* Hide text when sidebar is collapsed */}
                <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
                  <span className="text-lg font-bold">
                    Groomly
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Management System
                  </span>
                </div>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>


      {/* Main navigation links */}
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            Main Menu
          </SidebarGroupLabel>

          <SidebarGroupContent>
            <Suspense fallback={<NavLinks items={menuItems} pathname={null} />}>
              <ActiveNavLinks items={menuItems} />
            </Suspense>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Owner-only links: price list and staff accounts */}
        {isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel>
              Owner
            </SidebarGroupLabel>

            <SidebarGroupContent>
              <Suspense fallback={<NavLinks items={ownerItems} pathname={null} />}>
                <ActiveNavLinks items={ownerItems} />
              </Suspense>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>


      {/* Footer navigation */}
      <SidebarFooter className="border-t border-sidebar-border p-3 group-data-[collapsible=icon]:p-2">
        {/* Settings (owner only: they belong to the whole salon) */}
        {isAdmin && (
          <Suspense fallback={<NavLinks items={footerItems} pathname={null} />}>
            <ActiveNavLinks items={footerItems} />
          </Suspense>
        )}

        <SidebarMenu>
          {/* Sign out */}
          <SidebarMenuItem>
            <SignOutButton />
          </SidebarMenuItem>

          {/* Expand or collapse the sidebar */}
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={toggleSidebar}
              className="hover:bg-blue-50 hover:text-blue-700 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:justify-center"
            >
              {collapsed ? (
                <PanelLeftOpen className="size-5" />
              ) : (
                <PanelLeftClose className="size-5" />
              )}

              <span className="group-data-[collapsible=icon]:hidden">
                {isMobile ? "Close menu" : "Collapse sidebar"}
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>

        </SidebarMenu>
      </SidebarFooter>

    </Sidebar>
  );
}
