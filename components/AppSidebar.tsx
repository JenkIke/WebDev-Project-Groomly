"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  LayoutDashboard,
  PawPrint,
  Users,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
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

// Reads the current URL to highlight the active link. usePathname() must sit
// inside <Suspense> (cacheComponents), so it lives in its own component.
function ActiveNavLinks() {
  const pathname = usePathname();
  const router = useRouter();
  const { isMobile, state, toggleSidebar, setOpenMobile } = useSidebar();
  const collapsed = !isMobile && state === "collapsed";
  return <NavLinks pathname={pathname} />;
}

// The menu links. While the URL is not known yet, pathname is null and no
// link is highlighted, so the sidebar still renders straight away.
function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <SidebarMenu>
      {menuItems.map((item) => {
        const isActive =
          pathname !== null &&
          (item.url === "/"
            ? pathname === "/"
            : pathname === item.url || pathname.startsWith(item.url + "/"));

        return (
          <SidebarMenuItem key={item.title}>
            <Link href={item.url}>
              <SidebarMenuButton
                isActive={isActive}
                tooltip={item.title}
                className="hover:bg-blue-50 hover:text-blue-700 data-[active=true]:bg-blue-100 data-[active=true]:text-blue-700"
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

export function AppSidebar() {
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
            <Suspense fallback={<NavLinks pathname={null} />}>
              <ActiveNavLinks />
            </Suspense>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Footer information */}
      <SidebarFooter className="border-t border-sidebar-border p-3 group-data-[collapsible=icon]:p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Expand sidebar"
              onClick={toggleSidebar}
              className="hover:bg-blue-50 hover:text-blue-700 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:justify-center"
            >
              {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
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
