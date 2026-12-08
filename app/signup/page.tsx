/*
 * File: app/signup/page.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-11-27
 * Description: Route for /signup, the public page where a salon owner creates
 * a new Groomly salon account. It takes no input from the visitor itself. On
 * the server it checks whether SIGNUP_CODE is set in .env, so the code value
 * never reaches the browser, and passes only "an invite code is needed" to
 * the form. It then renders SignupForm centred on the screen. The output is
 * the sign-up page; signed-in users are sent to the dashboard by proxy.ts.
 */
import { SignupForm } from "./signup-form";

export default function SignupPage() {
  // Server component: reads .env, so the code itself never reaches the browser.
  const needsCode = Boolean(process.env.SIGNUP_CODE);

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <SignupForm needsCode={needsCode} />
    </main>
  );
}
