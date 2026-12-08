/*
 * File: app/login/actions.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-11-27
 * Description: Server action behind the /login form (Account and login service). Its
 * input is the submitted email and password. It calls NextAuth's signIn()
 * with the credentials provider, which checks them against the database
 * (lib/auth/auth.ts). A wrong email or password returns "Invalid email or
 * password."; any other auth problem returns a general error. On success
 * NextAuth redirects to the dashboard by throwing a redirect, so that error
 * is re-thrown on purpose. The output is an error message for the form or a
 * signed-in session.
 */
"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth/auth";

export async function authenticate(
  _previousState: string | undefined,
  formData: FormData
) {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return error.type === "CredentialsSignin"
        ? "Invalid email or password."
        : "Something went wrong. Please try again.";
    }
    // A successful sign-in redirects by throwing, so it must be re-thrown.
    throw error;
  }
}
