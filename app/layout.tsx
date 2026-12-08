/*
 * File: app/layout.tsx
 * Author: Evgeny Kutepov
 * Edited by: Harderick Dhillon, Jedidiah Belayneh, Isaac Jenkins
 * Date: 2026-11-24
 * Description: The root layout that wraps every page of the app. Its input is the page
 * being shown. It sets the page language and loads the Geist font, then
 * renders AppShell, which checks the session and adds the sidebar and header
 * for signed-in users. AppShell sits inside a Suspense boundary because,
 * with cacheComponents turned on, anything that reads the session or cookies
 * must be inside one or the build fails. The output is the full HTML
 * document around the page.
 */
import "./globals.css";
import { Suspense } from "react";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { AppShell } from "@/components/AppShell";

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
        <Suspense fallback={<div className="min-h-screen" />}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}
