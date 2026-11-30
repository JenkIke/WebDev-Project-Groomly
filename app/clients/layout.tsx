/*
 * File: app/clients/layout.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-11-29
 * Description: Shared layout for every route under /clients. Its input is the
 * page being rendered (the client list or a single client's profile). It wraps
 * that page in ClientsProvider, so both pages read and change the same client
 * and dog data, and changes made on one page are still there after navigating
 * to the other. Output is the wrapped page. When the API is connected, the
 * provider can be replaced or changed to fetch from /api/clients.
 */
import { ClientsProvider } from "@/components/clients/ClientsProvider";

export default function ClientsLayout({ children }: { children: React.ReactNode }) {
  return <ClientsProvider>{children}</ClientsProvider>;
}
