/*
 * File: app/signup/signup-form.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Edited by: Isaac Jenkins
 * Date: 2026-11-27
 * Description: The sign-up form shown on /signup, for a salon owner creating
 * a new Groomly salon. Its input is whether an invite code is required (from
 * the page) and what the visitor types: name, email, password, confirmation
 * and, if needed, the invite code. It sends the form to the register server
 * action with React's useActionState hook, disables the button while waiting,
 * and shows the error message the action returns. The output is a new owner
 * account and log-in, or an error under the form. Employees don't sign up
 * here; the owner creates their accounts on /admin/staff.
 */
"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { register } from "./actions";

export function SignupForm({ needsCode }: { needsCode: boolean }) {
  const [errorMessage, formAction, isPending] = useActionState(
    register,
    undefined
  );

  return (
    <form action={formAction} className="w-full max-w-sm space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Create your Groomly salon</h1>
        <p className="text-sm text-muted-foreground">
          For salon owners. Employees: ask your owner to add you, then log in.
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">
          Name
        </label>
        <Input id="name" name="name" autoComplete="name" required />
      </div>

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
          Password (8+ characters)
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="confirmPassword" className="text-sm font-medium">
          Confirm password
        </label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>

      {needsCode && (
        <div className="space-y-2">
          <label htmlFor="inviteCode" className="text-sm font-medium">
            Invite code
          </label>
          <Input id="inviteCode" name="inviteCode" required />
        </div>
      )}

      {errorMessage && (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Creating account..." : "Sign up"}
      </Button>

      <p className="text-center text-sm">
        Already have an account?{" "}
        <Link href="/login" className="underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
