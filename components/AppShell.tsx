import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { AppHeader } from "@/components/AppHeader";
import { MobileSidebarButton } from "@/components/MobileSidebarButton";
import { auth } from "@/lib/auth/auth";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (!session) return children;

  return (
    <SidebarProvider>
      <AppSidebar />
      <MobileSidebarButton />

      <SidebarInset className="min-w-0">
        <AppHeader />

        {/* Content of the selected page */}
        <main className="flex-1 min-w-0">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
