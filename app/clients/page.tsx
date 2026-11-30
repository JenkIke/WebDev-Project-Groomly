/*
 * File: app/clients/page.tsx
 * Author: Isaac Jenkins (STAX OVERFLOWERS)
 * Date: 2026-11-29
 * Description: Route for /clients, the Client management service from the
 * Groomly architecture (Admin and Staff access). The page takes no input of its
 * own; it sets the browser tab title and renders the ClientList component,
 * which handles searching, paging and adding clients. Output is the full client
 * list page. Keeping this file a small server component lets the interactive
 * parts live in client components while the route stays simple.
 */
import type { Metadata } from "next";
import { ClientList } from "@/components/clients/ClientList";

export const metadata: Metadata = {
  title: "Clients · Groomly",
};

export default function ClientsPage() {
  return <ClientList />;
}
