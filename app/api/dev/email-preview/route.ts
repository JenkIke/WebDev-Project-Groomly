// File: app/api/dev/email-preview/route.ts
// Author: Harderick Dhillon (STAX OVERFLOWERS)
// Date: 2026-12-05
//
// DEV-ONLY: preview and test-send the reminder emails using FAKE data.
// Nothing here touches the database.
//
//   http://localhost:3000/api/dev/email-preview                → client email in the browser
//   http://localhost:3000/api/dev/email-preview?type=groomer   → groomer's daily schedule in the browser
//   http://localhost:3000/api/dev/email-preview?send=1         → actually sends BOTH emails to TEST_EMAIL
//
// Edit lib/email-templates.ts, save, refresh the page to see the change.
// Delete this file (or leave it; it's blocked in production) when you're done.
import { sendEmail } from "@/lib/email";
import {
  clientReminderEmail,
  groomerDigestEmail,
  type ReminderInfo,
  type ScheduleItem,
} from "@/lib/email-templates";
import { INLINE_IMAGES } from "@/lib/email-images";

// Fake appointment. Change anything here to see how the email handles it
// (long names, no services, an apostrophe like "O'Brien"...).
function fakeInfo(): ReminderInfo {
  const tomorrow2pm = new Date();
  tomorrow2pm.setDate(tomorrow2pm.getDate() + 1);
  tomorrow2pm.setHours(14, 0, 0, 0); // 2:00 PM in the server's local time

  return {
    clientName: "Jordan Smith",
    dogName: "Biscuit",
    groomerName: "Alex (Groomly Test)",
    startTime: tomorrow2pm,
    services: ["Full Groom", "Nail Trim"],
    // Fake Settings page values. Empty wording ("") uses the defaults.
    // The real groomer's settings can be previewed on the /settings page.
    settings: {
      businessPhone: "4035550123",
      businessPhoneCountryCode: "1",
      businessAddress: "1301 16 Ave NW, Calgary, AB",
      businessPostalCode: "T2M 0L4",
      emailSubject: "",
      emailMessage: "",
      emailSignOff: "",
      emailHeading: "",
      emailLabelWhen: "",
      emailLabelServices: "",
      emailLabelGroomer: "",
    },
  };
}

// Fake day for the groomer's schedule: three appointments, deliberately
// listed OUT of order, to check the email sorts them earliest-first.
function fakeSchedule(): ScheduleItem[] {
  const at = (hour: number) => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  return [
    { startTime: at(14), dogName: "Biscuit", clientName: "Jordan Smith", services: ["Full Groom", "Nail Trim"] },
    { startTime: at(9), dogName: "Luna", clientName: "Priya Patel", services: ["Bath & Brush"] },
    { startTime: at(11), dogName: "Max", clientName: "Sam O'Brien", services: [] },
  ];
}

const FAKE_GROOMER = "Alex (Groomly Test)";

export async function GET(request: Request) {
  // Safety: this route must never be reachable on the live site,
  // otherwise anyone could make your Gmail send emails.
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }

  // Read the ?type= and ?send= parts of the URL
  const params = new URL(request.url).searchParams;
  // Fake client, so the opt-out link opens the page with "This link isn't valid".
  // Real reminders link to each client's own signed page.
  const info = { ...fakeInfo(), unsubscribeUrl: `${new URL(request.url).origin}/unsubscribe?c=sample` };

  // ---- SEND MODE: send both emails to the address in TEST_EMAIL ----
  if (params.get("send") === "1") {
    const to = process.env.TEST_EMAIL;
    if (!to) {
      return Response.json(
        { error: "Add TEST_EMAIL=you@example.com to .env, then restart npm run dev" },
        { status: 400 }
      );
    }
    try {
      // Same email to both, so you can see the client AND groomer versions
      await sendEmail({ to, ...clientReminderEmail(info) });
      await sendEmail({ to, ...groomerDigestEmail(FAKE_GROOMER, fakeSchedule(), fakeSchedule()[0].startTime) });
      return Response.json({ ok: true, sentTo: to, emails: ["client", "groomer"] });
    } catch (err) {
      // Usually a wrong App Password / GMAIL_USER, or .env not reloaded
      return Response.json({ ok: false, error: String(err) }, { status: 500 });
    }
  }

  // ---- PREVIEW MODE: show the email as a web page (nothing is sent) ----
  const type = params.get("type") === "groomer" ? "groomer" : "client";
  const email =
    type === "groomer"
      ? groomerDigestEmail(FAKE_GROOMER, fakeSchedule(), fakeSchedule()[0].startTime)
      : clientReminderEmail(info);

  // In a real inbox, "cid:..." points at an attached image (logo, pin icon).
  // A browser has no attachments, so for the preview only we swap each one
  // for a data: URL (which browsers can show, but Gmail can't).
  let previewHtml = email.html;
  for (const img of INLINE_IMAGES) {
    previewHtml = previewHtml.replaceAll(`cid:${img.cid}`, `data:image/png;base64,${img.base64}`);
  }

  // The email is a complete HTML document, so it's shown inside an <iframe>
  // (a page within the page) to keep its styles separate from this toolbar.
  // srcdoc needs " and & escaped because the whole email sits inside srcdoc="...".
  const srcdoc = previewHtml.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const safeText = email.text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

  const page = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Email preview: ${type}</title></head>
<body style="font-family: system-ui, sans-serif; background:#e5e7eb; margin:0; padding:24px;">
  <p>
    <a href="?type=client">Client email</a> |
    <a href="?type=groomer">Groomer email</a> |
    <a href="?send=1">Send both to TEST_EMAIL</a>
  </p>
  <p><strong>Subject:</strong> ${email.subject.replace(/</g, "&lt;")}</p>

  <!-- How the inbox shows it (the html version) -->
  <iframe srcdoc="${srcdoc}" style="width:100%; max-width:680px; height:720px; border:1px solid #ccc; background:white;"></iframe>

  <!-- The plain-text fallback -->
  <h4>Plain-text version</h4>
  <pre style="white-space:pre-wrap; max-width:600px;">${safeText}</pre>
</body>
</html>`;

  return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
