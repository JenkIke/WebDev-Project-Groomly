import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

// Note: don't call auth() / cookies() directly here. With cacheComponents on,
// request data in the root layout must sit inside <Suspense> or the build fails.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={cn("font-sans", geist.variable)}
    >
      <body className="min-h-screen">
        <SidebarProvider>
          <AppSidebar />

          <SidebarInset className="min-w-0">
            {/* Header with sidebar toggle */}
            <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
              <SidebarTrigger />

              <span className="text-sm font-medium text-muted-foreground">
                Groomly
              </span>
            </header>

            {/* Content of the selected page */}
            <main className="flex-1 min-w-0">
              
              {children}
            </main>
          </SidebarInset>
        </SidebarProvider>
      </body>
    </html>
  );
}