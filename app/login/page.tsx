/*
 * File: app/login/page.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Isaac Jenkins
 * Date: 2026-11-27
 * Description: Route for /login, the public log-in page for salon owners and employees.
 * Its input is the email and password the user types. The form sends them to
 * the authenticate server action with React's useActionState hook, disables
 * the button while it waits, and shows the returned error message under the
 * fields. Employees use the email and password their owner set on
 * /admin/staff. The output is a signed-in session and a redirect to the
 * dashboard, or an error message; the page also links to /signup for new
 * salon owners.
 */
"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authenticate } from "./actions";

export default function LoginPage() {
  const [errorMessage, formAction, isPending] = useActionState(
    authenticate,
    undefined
  );

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form action={formAction} className="w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-semibold">Groomly login</h1>

        <div className="space-y-2">
          <label htmlFor="email" className="text-sm font-medium">
            Email
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="password" className="text-sm font-medium">
            Password
          </label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>

        {errorMessage && (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Signing in..." : "Sign in"}
        </Button>

        <p className="text-center text-sm">
          Opening a new salon?{" "}
          <Link href="/signup" className="underline">
            Create an owner account
          </Link>
        </p>
      </form>
    </main>
  );
}
