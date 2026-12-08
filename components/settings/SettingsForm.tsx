/*
 * File: components/settings/SettingsForm.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: Main view of the /settings page. It loads the signed-in
 * groomer's settings from GET /api/settings, then shows a form with three
 * sections: email notifications (on/off switches for the daily schedule and
 * the client reminders, and where the schedule is sent), the phone and
 * address (with postal code) that clients see, and the wording of the
 * client reminder email (subject, heading, message, the labels of the
 * details box and sign-off, with {client}, {dog} and {groomer} placeholders). Empty fields fall back to the defaults, shown greyed out.
 * A live preview renders the real reminder email from the values being
 * typed, before they're saved: beside the form on wide screens, below it on
 * tablets and phones. At the bottom, "Send test email" emails that same
 * preview to the groomer's own inbox, so they can check how it lands. Saving checks the values with the same Zod schema the
 * server uses, then sends them to PUT /api/settings; server errors are shown
 * under the matching fields.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, ExternalLink, Mail, Send, Store } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, firstFieldErrors, textareaClassName } from "@/components/clients/FormField";
import { ApiError, getSettings, sendSettingsTestEmail, updateSettings, type SettingsResponse } from "@/lib/api-client";
import { settingsInputSchema } from "@/lib/validation";
import { PhoneInput } from "@/components/PhoneInput";
import { Switch } from "@/components/Switch";
import { formatPhoneInput } from "@/lib/clients";
import { DEFAULT_EMAIL, PLACEHOLDERS, fullAddress, sampleAppointment, type Settings } from "@/lib/settings";
import { clientReminderEmail, mapsLink } from "@/lib/email-templates";
import { INLINE_IMAGES } from "@/lib/email-images";

type LoadStatus = "loading" | "ready" | "error";

// The text fields and the on/off fields, so TypeScript knows which is which
type TextField = Exclude<keyof Settings, "scheduleEmailsEnabled" | "clientRemindersEnabled">;
type SwitchField = "scheduleEmailsEnabled" | "clientRemindersEnabled";

// Taller inputs (40px instead of 32px) so they're easy to tap on a tablet
const TOUCH_INPUT = "h-10";

/** Copies the saved settings into form values (phone shown as 403-555-0123). */
function toFormValues(settings: Settings): Settings {
  return { ...settings, businessPhone: formatPhoneInput(settings.businessPhone) };
}

// ---------------------------------------------------------------------------
// On/off switch
// ---------------------------------------------------------------------------

/**
 * A large on/off switch row: title and description on the left, switch on
 * the right. The whole row is a <label>, so tapping anywhere on it toggles
 * the switch, which makes it easy to hit on a tablet. role="switch" and
 * aria-checked tell screen readers it's an on/off control.
 */
function SwitchRow({ id, title, description, checked, onChange }: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-lg border p-3 hover:bg-blue-50/50"
    >
      <span className="flex flex-col">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">{description}</span>
      </span>
      {/* The shared blue switch (components/Switch.tsx) */}
      <Switch id={id} checked={checked} onChange={onChange} />
    </label>
  );
}

// ---------------------------------------------------------------------------
// Settings form
// ---------------------------------------------------------------------------

export function SettingsForm() {
  // ---- Loaded data ----
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [account, setAccount] = useState<SettingsResponse["account"] | null>(null);
  const [values, setValues] = useState<Settings | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  // ---- Saving ----
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  // ---- Test email ----
  const [isSendingTest, setIsSendingTest] = useState(false);
  // ok = green message, error = red message
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  // ---- Load the settings ----
  useEffect(() => {
    const controller = new AbortController();
    getSettings(controller.signal)
      .then((data) => {
        setAccount(data.account);
        setValues(toFormValues(data.settings));
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error"); // ignore if the user left the page
      });
    return () => controller.abort();
  }, [reloadCount]);

  // ---- Live preview ----
  // Re-builds the real client email whenever a value changes (useMemo skips
  // the work when nothing changed). It uses the UNSAVED values, so the
  // groomer sees their wording before saving.
  const preview = useMemo(() => {
    if (!values || !account) return null;

    const email = clientReminderEmail({
      // A made-up client, dog and time (lib/settings.ts), since this is only a
      // preview. The test email uses the same sample, so they match.
      ...sampleAppointment(),
      groomerName: account.name,
      settings: values,
      // Real emails get each client's own link; "#" just shows where it appears
      unsubscribeUrl: "#",
    });

    // In a real inbox, "cid:..." points at the attached logo and icons. The
    // browser has no attachments, so swap in the images as data: URLs.
    let html = email.html;
    for (const img of INLINE_IMAGES) {
      html = html.replaceAll(`cid:${img.cid}`, `data:image/png;base64,${img.base64}`);
    }
    return { subject: email.subject, html };
  }, [values, account]);

  // ---- Loading and error states ----
  if (status === "loading") {
    return <p className="mx-auto max-w-6xl p-4 text-muted-foreground md:p-6">Loading settings...</p>;
  }
  if (status === "error" || !values || !account) {
    return (
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 p-4 md:p-6">
        <h1 className="text-2xl font-bold">Couldn&apos;t load your settings</h1>
        <p className="text-muted-foreground">Check your connection and try again.</p>
        <Button
          onClick={() => {
            setStatus("loading");
            setReloadCount((count) => count + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }

  // ---- Form helpers ----

  /** Updates one field, and clears its error and the "Saved" message. */
  function setField(name: keyof Settings, value: string | boolean) {
    setValues((current) => (current ? { ...current, [name]: value } : current));
    setErrors((current) => ({ ...current, [name]: "" }));
    setSavedMessage(null);
  }

  /** Shortcut for the props every text input needs: value, onChange, error state. */
  function bind(name: TextField) {
    return {
      id: name,
      name,
      value: values![name],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setField(name, event.target.value),
      "aria-invalid": errors[name] ? true : undefined,
    };
  }

  /** Shortcut for an on/off switch's props. */
  function bindSwitch(name: SwitchField) {
    return { id: name, checked: values![name], onChange: (checked: boolean) => setField(name, checked) };
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault(); // stop the browser from reloading the page
    setFormError(null);
    setSavedMessage(null);

    // 1. Check in the browser first, with the same rules the server uses
    const check = settingsInputSchema.safeParse(values);
    if (!check.success) {
      setErrors(firstFieldErrors(z.flattenError(check.error).fieldErrors));
      setFormError("Some fields need fixing.");
      return;
    }

    // 2. Send to the server
    setIsSaving(true);
    try {
      const saved = await updateSettings(check.data);
      setValues(toFormValues(saved.settings));
      setErrors({});
      setSavedMessage("Settings saved.");
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(firstFieldErrors(error.fieldErrors));
        setFormError(error.message);
      } else {
        setFormError("Could not save. Please try again.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  /**
   * "Send test email": checks the form like Save does, then asks the server
   * to email this preview to the groomer's own inbox. Unsaved changes are
   * included, so they can try wording before saving it.
   */
  async function handleSendTest() {
    setTestResult(null);
    const check = settingsInputSchema.safeParse(values);
    if (!check.success) {
      setErrors(firstFieldErrors(z.flattenError(check.error).fieldErrors));
      setTestResult({ ok: false, text: "Fix the fields marked in red first." });
      return;
    }
    setIsSendingTest(true);
    try {
      const { sentTo } = await sendSettingsTestEmail(check.data);
      setTestResult({
        ok: true,
        text: `Test email sent to ${sentTo}. It can take a minute to arrive. Check your spam folder too.`,
      });
    } catch (error) {
      setTestResult({
        ok: false,
        // e.g. "Please wait 20 seconds..." (429) or Gmail problems (500)
        text: error instanceof ApiError ? error.message : "Could not send. Please try again.",
      });
    } finally {
      setIsSendingTest(false);
    }
  }

  // A "Reset to default" link under each wording field. Called as
  // resetButton("emailSubject"): a plain function, not a <Component>, because
  // components defined inside another component get rebuilt on every render.
  // py-1 gives it a taller tap area on tablets.
  function resetButton(name: TextField) {
    if (!values![name]) return null; // already using the default
    return (
      <button
        type="button"
        onClick={() => setField(name, "")}
        className="w-fit py-1 text-sm text-blue-700 hover:underline"
      >
        Reset to default
      </button>
    );
  }

  const remindersOff = !values.clientRemindersEnabled;

  // ---- Page ----
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Choose which emails are sent, how clients can reach you, and what your reminder emails say.
        </p>
      </div>

      {/* Layout by screen width:
          - phones and tablets (under 1280px): one column, preview below the form
          - computers (xl, 1280px and up): form on the left, preview on the right
          Two columns on a tablet would squeeze both to half width. */}
      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        {/* Left column: the form, then the test email card under it */}
        <div className="flex flex-col gap-6">
          <form id="settings-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
            {/* ---- 1. Email notifications ---- */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="size-4 text-blue-600" /> Email notifications
                </CardTitle>
                <CardDescription>Turn each email on or off. Changes apply from the next email.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <SwitchRow
                  title="Daily schedule for me"
                  description="Every night around 11 PM: all your appointments for the next day."
                  {...bindSwitch("scheduleEmailsEnabled")}
                />
                {/* Only matters when the schedule is on, so it's disabled when off */}
                <Field
                  label="Send my schedule to"
                  htmlFor="notificationEmail"
                  error={errors.notificationEmail}
                  hint={`Leave empty to use your login email (${account.email}).`}
                  className={values.scheduleEmailsEnabled ? "" : "opacity-50"}
                >
                  <Input
                    type="email"
                    placeholder={account.email}
                    disabled={!values.scheduleEmailsEnabled}
                    className={TOUCH_INPUT}
                    {...bind("notificationEmail")}
                  />
                </Field>
                <SwitchRow
                  title="Reminder emails to my clients"
                  description="About 24 hours before each appointment, to clients who have an email."
                  {...bindSwitch("clientRemindersEnabled")}
                />
              </CardContent>
            </Card>

            {/* ---- 2. Business contact ---- */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Store className="size-4 text-blue-600" /> Business contact
                </CardTitle>
                <CardDescription>
                  Shown to clients in their reminder emails. Leave a field empty to hide it.
                </CardDescription>
              </CardHeader>
              {/* Tablets and up (md, 768px): 3 columns. The phone gets its own
                  row; the street address takes 2 columns and the postal code 1.
                  Phones: everything stacked. */}
              <CardContent className="grid gap-4 md:grid-cols-3">
                <Field
                  label="Phone number"
                  htmlFor="businessPhone"
                  // The country code box has its own error, shown here too
                  error={errors.businessPhone || errors.businessPhoneCountryCode}
                  hint="Country code, then the 10-digit number. Clients can tap it to call you."
                  className="md:col-span-3"
                >
                  <div className="max-w-xs">
                    <PhoneInput
                      id="businessPhone"
                      countryCode={values.businessPhoneCountryCode}
                      phone={values.businessPhone}
                      onCountryCodeChange={(value) => setField("businessPhoneCountryCode", value)}
                      onPhoneChange={(value) => setField("businessPhone", value)}
                      invalid={Boolean(errors.businessPhone || errors.businessPhoneCountryCode)}
                      className={TOUCH_INPUT}
                    />
                  </div>
                </Field>
                <Field
                  label="Address"
                  htmlFor="businessAddress"
                  error={errors.businessAddress}
                  hint="Street, city and province. Adds a Get directions button."
                  className="md:col-span-2"
                >
                  <Input placeholder="123 Main St NW, Calgary, AB" className={TOUCH_INPUT} {...bind("businessAddress")} />
                </Field>
                <Field
                  label="Postal code"
                  htmlFor="businessPostalCode"
                  error={errors.businessPostalCode}
                  hint="So directions find the exact spot."
                >
                  <Input
                    placeholder="T2M 0L4"
                    maxLength={7} // "T2M 0L4" is 7 characters with the space
                    autoCapitalize="characters" // capital letters keyboard on tablets
                    className={`uppercase ${TOUCH_INPUT}`}
                    {...bind("businessPostalCode")}
                  />
                </Field>
                {/* Lets the groomer check that Google Maps finds the right place.
                    fullAddress() joins the street and postal code, like the email does. */}
                {values.businessAddress.trim() && (
                  <a
                    href={mapsLink(fullAddress(values.businessAddress, values.businessPostalCode))}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-fit items-center gap-1 py-1 text-sm text-blue-700 hover:underline md:col-span-3"
                  >
                    Check this address on Google Maps <ExternalLink className="size-3.5" />
                  </a>
                )}
              </CardContent>
            </Card>

            {/* ---- 3. Client reminder email wording ---- */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="size-4 text-blue-600" /> Client reminder email
                </CardTitle>
                <CardDescription>
                  Write it your way. Leave a field empty to use the default shown in grey.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {remindersOff && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    Client reminders are turned off, so clients won&apos;t receive this email.
                  </p>
                )}

                {/* The placeholders they can use, e.g. {dog} */}
                <div className="rounded-lg bg-blue-50 p-3 text-sm">
                  <p className="mb-1 font-medium text-blue-700">Words that fill in automatically</p>
                  <ul className="flex flex-col gap-0.5">
                    {PLACEHOLDERS.map((p) => (
                      <li key={p.token}>
                        <code className="rounded bg-white px-1 text-blue-700">{p.token}</code>{" "}
                        <span className="text-muted-foreground">{p.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Field label="Subject" htmlFor="emailSubject" error={errors.emailSubject}>
                  <Input placeholder={DEFAULT_EMAIL.subject} className={TOUCH_INPUT} {...bind("emailSubject")} />
                  {resetButton("emailSubject")}
                </Field>
                <Field
                  label="Heading"
                  htmlFor="emailHeading"
                  error={errors.emailHeading}
                  hint="The big title at the top of the email."
                >
                  <Input placeholder={DEFAULT_EMAIL.heading} className={TOUCH_INPUT} {...bind("emailHeading")} />
                  {resetButton("emailHeading")}
                </Field>
                <Field label="Message" htmlFor="emailMessage" error={errors.emailMessage}>
                  <textarea
                    rows={4}
                    placeholder={DEFAULT_EMAIL.message}
                    className={textareaClassName}
                    {...bind("emailMessage")}
                  />
                  {resetButton("emailMessage")}
                </Field>

                {/* The labels on the left of the appointment details box.
                    e.g. "When" could become "What day", "Groomer" could be "Your stylist".
                    Three across on tablets and up (sm, 640px), stacked on phones. */}
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-medium">Appointment details labels</legend>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Date and time" htmlFor="emailLabelWhen" error={errors.emailLabelWhen}>
                      <Input placeholder={DEFAULT_EMAIL.labelWhen} className={TOUCH_INPUT} {...bind("emailLabelWhen")} />
                      {resetButton("emailLabelWhen")}
                    </Field>
                    <Field label="Services" htmlFor="emailLabelServices" error={errors.emailLabelServices}>
                      <Input placeholder={DEFAULT_EMAIL.labelServices} className={TOUCH_INPUT} {...bind("emailLabelServices")} />
                      {resetButton("emailLabelServices")}
                    </Field>
                    <Field label="Groomer" htmlFor="emailLabelGroomer" error={errors.emailLabelGroomer}>
                      <Input placeholder={DEFAULT_EMAIL.labelGroomer} className={TOUCH_INPUT} {...bind("emailLabelGroomer")} />
                      {resetButton("emailLabelGroomer")}
                    </Field>
                  </div>
                </fieldset>
                <Field
                  label="Sign-off"
                  htmlFor="emailSignOff"
                  error={errors.emailSignOff}
                  hint="Press Enter for a new line, e.g. Sincerely, then your name and title."
                >
                  <textarea
                    rows={3}
                    placeholder={DEFAULT_EMAIL.signOff}
                    className={textareaClassName}
                    {...bind("emailSignOff")}
                  />
                  {resetButton("emailSignOff")}
                </Field>
              </CardContent>
            </Card>
          </form>

          {/* ---- 4. Test email ----
              Outside the <form> on purpose: its button must not trigger Save. */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="size-4 text-blue-600" /> Test your email
              </CardTitle>
              <CardDescription>
                See it for real: we&apos;ll send the email shown in the preview to your own inbox, with a
                sample appointment. It uses what&apos;s on this page now, even before you save, so you can
                try changes first. Only you get it, never your clients.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {/* The server reads the address from the database (so it can't be
                  pointed at someone else), which means the SAVED one is used */}
              <p className="text-xs text-muted-foreground">
                It goes to your &quot;Send my schedule to&quot; email, or your login email ({account.email}) if
                that&apos;s empty. Changed it? Save first.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleSendTest}
                disabled={isSendingTest}
                className="h-10 w-full sm:w-fit"
              >
                <Send className="size-4" />
                {isSendingTest ? "Sending..." : "Send test email"}
              </Button>
              {testResult && (
                <p
                  role={testResult.ok ? "status" : "alert"}
                  className={`rounded-lg border px-3 py-2 text-sm ${
                    testResult.ok
                      ? "border-green-200 bg-green-50 text-green-800"
                      : "border-red-200 bg-red-50 text-destructive"
                  }`}
                >
                  {testResult.text}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ---- Live preview (on computers it stays in view while the form scrolls) ---- */}
        <Card className="xl:sticky xl:top-4">
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>
              What a client sees, with a sample appointment. Updates as you type.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {preview && (
              <>
                <p className="text-sm">
                  <span className="text-muted-foreground">Subject: </span>
                  {preview.subject}
                </p>
                {/* The email is a full HTML page, so it goes in an <iframe>
                    (a page inside the page) to keep its styles separate */}
                {/* onLoad grows the iframe to fit the email exactly, so there's no
                    empty space or inner scrollbar. It runs again each time the
                    preview changes (e.g. adding an address adds the button). */}
                <iframe
                  title="Email preview"
                  srcDoc={preview.html}
                  onLoad={(event) => {
                    const frame = event.currentTarget;
                    const height = frame.contentDocument?.documentElement.scrollHeight;
                    if (height) frame.style.height = `${height}px`;
                  }}
                  className={`h-[600px] w-full rounded-lg border bg-white ${remindersOff ? "opacity-50" : ""}`}
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ---- Save bar ----
          Sticks to the bottom of the screen, so Save is always within reach
          without scrolling, on any screen size. form="settings-form" links
          this button to the form above, even though it sits outside it. */}
      {/* The button is on the RIGHT (justify-end): on tablets the round blue
          menu button floats over the bottom-left corner and would cover it. */}
      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        {formError && (
          <p role="alert" className="text-sm text-destructive">{formError}</p>
        )}
        {savedMessage && (
          <p role="status" className="text-sm text-blue-700">{savedMessage}</p>
        )}
        <Button type="submit" form="settings-form" size="lg" disabled={isSaving} className="h-10 px-5">
          {isSaving ? "Saving..." : "Save settings"}
        </Button>
      </div>
    </div>
  );
}
