/*
 * File: components/admin/OwnerOnly.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-12-07
 * Description: Server-side guard for the owner-only pages (/admin/services,
 * /admin/staff and /settings). Its input is the page content passed as
 * children plus the visitor's session. It calls requireAdmin(), which sends a
 * signed-out visitor to /login and an employee (STAFF) to the dashboard. The
 * output is the page content, rendered only for the salon owner (ADMIN). This
 * is the second of three role checks: proxy.ts redirects first, and every
 * owner-only API route checks the role again. Pages render it inside
 * <Suspense> because it reads the session (cacheComponents rule).
 */
import { requireAdmin } from "@/lib/auth/session";

export async function OwnerOnly({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return children;
}
