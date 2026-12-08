// File: lib/email-templates.ts
// Author: Harderick Dhillon (STAX OVERFLOWERS)
// Date: 2026-12-05
//
// The WORDING and LOOK of each email lives here, separate from the sending
// logic (lib/email.ts) and the scheduling logic (app/api/cron/reminders).
// To change how an email looks, you only ever edit this file.
// Preview your changes at http://localhost:3000/api/dev/email-preview
//
// IMPORTANT: Email HTML is NOT like website HTML. Gmail/Yahoo/Outlook strip <style>
// tags, flexbox and most modern CSS. That's why this uses old-school <table>
// layouts and inline style="..." on every element: it's the only approach
// that looks the same in every inbox.
//
// This file has no database or server-only imports, so the Settings page can
// also use it in the browser for its live preview.
import { LOGO_CID, PAW_CID, PIN_CID } from "@/lib/email-images";
import { formatPhoneWithCode, telHref } from "@/lib/clients";
import { emailWording, fillPlaceholders, fullAddress, type Settings } from "@/lib/settings";

// The groomer's address, phone and wording now come from their Settings page
// (saved on the User row), passed in through ReminderInfo.settings.

// Tap-to-call links ("tel:+14035550123") come from telHref() in lib/clients.ts,
// which puts the groomer's country code in front of the number.

// Brand colours (blue-600 is the sidebar logo colour)
const BLUE = "#2563eb";
const TEXT = "#111827";
const MUTED = "#6b7280";

// Names come from user input. If someone types "<b>Rex</b>" as a dog name,
// escaping turns the tags into harmless text instead of real HTML.
function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)
  );
}

// Google's official "universal" Maps link. On a phone it opens the Google Maps
// app (or asks which maps app to use); on a computer it opens maps in the browser.
// encodeURIComponent turns spaces and commas into URL-safe codes (%20, %2C).
export function mapsLink(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

// The server runs in UTC, so a Date must be converted to Calgary time before
// showing it, or a 2 PM appointment would show as 9 PM.
// "America/Edmonton" is the official name for Calgary's time zone.
export function formatTime(date: Date) {
  return date.toLocaleString("en-CA", {
    timeZone: "America/Edmonton",
    weekday: "long",   // "Saturday"
    month: "long",     // "December"
    day: "numeric",    // "6"
    hour: "numeric",   // "2"
    minute: "2-digit", // "05" instead of "5"
  });
}

// Everything a template needs to know about one appointment.
export type ReminderInfo = {
  clientName: string;
  dogName: string;
  groomerName: string;
  startTime: Date;
  services: string[]; // e.g. ["Full Groom", "Nail Trim"]
  // The groomer's own phone, address and wording, from their Settings page
  settings: Pick<
    Settings,
    | "businessPhone"
    | "businessPhoneCountryCode"
    | "businessAddress"
    | "businessPostalCode"
    | "emailSubject"
    | "emailMessage"
    | "emailSignOff"
    | "emailHeading"
    | "emailLabelWhen"
    | "emailLabelServices"
    | "emailLabelGroomer"
  >;
  // The client's personal "Opt out of these emails" link (lib/unsubscribe.ts).
  // Optional so previews can leave it out; real reminders always pass it.
  unsubscribeUrl?: string;
};

// Turns text the groomer typed into safe HTML: escape it first (so "<" can't
// break the email), then turn each new line into a <br> line break.
function textToHtml(text: string) {
  return escapeHtml(text).replace(/\n/g, "<br>");
}

// ---------------------------------------------------------------------------
// SHARED LAYOUT: logo header + white card + no-reply footer.
// Both emails call this, so a design change here updates both at once.
// ---------------------------------------------------------------------------
function layout({ preheader, body, footerNote, subtitle }: {
  subtitle?: string;  // small grey line under "Groomly". Leave it out to show only "Groomly".
  preheader: string;  // grey preview text shown next to the subject in the inbox list
  body: string;       // the main content (already-escaped HTML)
  footerNote: string; // extra footer line (already-escaped HTML)
}) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body style="margin:0; padding:0; background:#f3f4f6;">
  <!-- Hidden preheader: inboxes show this as the preview line -->
  <div style="display:none; max-height:0; overflow:hidden;">${preheader}</div>

  <!-- Outer table = grey background across the whole email -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;">
    <tr>
      <td align="center" style="padding:24px 12px;">

        <!-- Inner table = the 600px-wide column (shrinks on phones) -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
               style="max-width:600px; font-family:Arial, Helvetica, sans-serif; color:${TEXT};">

          <!-- HEADER: logo + app name -->
          <tr>
            <td style="padding:0 0 16px 0;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-right:12px;">
                    <!-- cid: points at the logo attached in lib/email.ts -->
                    <img src="cid:${LOGO_CID}" width="48" height="48" alt="Groomly"
                         style="display:block; border:0; border-radius:12px;">
                  </td>
                  <td>
                    <div style="font-size:22px; font-weight:bold;">Groomly</div>
                    ${
                      // Only add the subtitle line if one was passed in;
                      // otherwise insert nothing ("")
                      subtitle
                        ? `<div style="font-size:12px; color:${MUTED};">${subtitle}</div>`
                        : ""
                    }
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- CARD: the actual message -->
          <tr>
            <td style="background:#ffffff; border:1px solid #e5e7eb; border-radius:12px; padding:28px; font-size:15px; line-height:1.6;">
              ${body}
            </td>
          </tr>

          <!-- FOOTER: no-reply disclaimer -->
          <tr>
            <td style="padding:20px 8px 0 8px; font-size:12px; line-height:1.5; color:${MUTED}; text-align:center;">
              This is an automated message sent from a no-reply address.
              Please do not reply to this email, as replies are not monitored.<br>
              ${footerNote}<br><br>
              &copy; ${new Date().getFullYear()} Groomly
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// One "Label: value" row in the details table. Used by both emails.
function detailRow(label: string, valueHtml: string) {
  return `
    <tr>
      <td style="padding:6px 16px 6px 0; color:${MUTED}; white-space:nowrap; vertical-align:top;">${label}</td>
      <td style="padding:6px 0; font-weight:bold; vertical-align:top;">${valueHtml}</td>
    </tr>`;
}

// ---------------------------------------------------------------------------
// EMAIL #1: sent to the CLIENT (the pet owner)
// Returns { subject, text, html }, exactly what sendEmail() expects,
// so the route can spread it: sendEmail({ to, ...clientReminderEmail(info) })
// ---------------------------------------------------------------------------
export function clientReminderEmail(info: ReminderInfo) {
  const when = formatTime(info.startTime);
  const services = info.services.join(", ") || "Grooming";
  const { businessPhone, businessPhoneCountryCode } = info.settings;
  // Street + postal code in one line, e.g. "1301 16 Ave NW, Calgary, AB T2M 0L4".
  // The postal code is what makes Google Maps find the exact building.
  const businessAddress = fullAddress(info.settings.businessAddress, info.settings.businessPostalCode);

  // ---- The groomer's wording, with placeholders filled in ----
  // emailWording() picks the groomer's own text, or the default if they left
  // it empty. fillPlaceholders() swaps {client}, {dog}, {groomer} for real names.
  const names = { client: info.clientName, dog: info.dogName, groomer: info.groomerName };
  const wording = emailWording(info.settings);
  const subject = fillPlaceholders(wording.subject, names);
  const message = fillPlaceholders(wording.message, names);
  const signOff = fillPlaceholders(wording.signOff, names);
  const heading = fillPlaceholders(wording.heading, names); // "See you soon, Biscuit!"
  // The labels on the left of the details box ("When" could become "What day")
  const { labelWhen, labelServices, labelGroomer } = wording;

  // Escape every user-typed value once, up front
  const dog = escapeHtml(info.dogName);
  const groomer = escapeHtml(info.groomerName);

  // ---- Address and phone are optional: only shown if the groomer set them ----
  const maps = businessAddress ? mapsLink(businessAddress) : "";
  const phoneText = businessPhone ? formatPhoneWithCode(businessPhoneCountryCode, businessPhone) : ""; // "+1 403-555-0123"
  // Tappable phone number, styled like the address link
  const phoneLink = businessPhone
    ? `<a href="${telHref(businessPhoneCountryCode, businessPhone)}" style="color:${BLUE}; text-decoration:underline;">${escapeHtml(phoneText)}</a>`
    : "";

  const addressRow = businessAddress
    ? detailRow(
        "Where",
        // The address itself is a link too, so tapping it opens Maps
        `<a href="${escapeHtml(maps)}" style="color:${BLUE}; text-decoration:underline;">${escapeHtml(businessAddress)}</a>`
      )
    : "";
  const phoneRow = businessPhone ? detailRow("Phone", phoneLink) : "";

  // "Button": a styled link inside a table cell, the most reliable way to make
  // a button that works in every email app. No address means no button.
  const directionsButton = businessAddress
    ? `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px 0;">
      <tr>
        <td style="background:${BLUE}; border-radius:8px;">
          <a href="${escapeHtml(maps)}" target="_blank"
             style="display:inline-block; padding:12px 22px; color:#ffffff; font-weight:bold; text-decoration:none;">
            <!-- White MapPin icon (see lib/email-images.ts).
                 vertical-align + margin line it up with the text. -->
            <img src="cid:${PIN_CID}" width="20" height="20" alt=""
                 style="border:0; vertical-align:-4px; margin-right:6px;">Get directions
          </a>
        </td>
      </tr>
    </table>`
    : "";

  const body = `
    <!-- Blue PawPrint icon after the text (see lib/email-images.ts).
         vertical-align lines it up with the heading text. -->
    <!-- The heading is editable on the Settings page (default "See you soon, {dog}!") -->
    <h1 style="margin:0 0 12px 0; font-size:20px;">
      ${escapeHtml(heading)}
      <img src="cid:${PAW_CID}" width="24" height="24" alt=""
           style="border:0; vertical-align:-4px; margin-left:4px;">
    </h1>
    <!-- The groomer's message (Settings page). textToHtml keeps their line breaks. -->
    <p style="margin:0 0 20px 0;">${textToHtml(message)}</p>

    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px 0; font-size:15px;">
      ${detailRow(escapeHtml(labelWhen), when)}
      ${detailRow(escapeHtml(labelServices), escapeHtml(services))}
      ${detailRow(escapeHtml(labelGroomer), groomer)}
      ${addressRow}
      ${phoneRow}
    </table>
    ${directionsButton}
    <!-- The groomer's sign-off (Settings page), e.g. "Sincerely,\nJonathan" -->
    <p style="margin:0;">${textToHtml(signOff)}</p>
  `;

  // Footer: "do not reply" should always say what to do instead.
  // Use the phone if there is one, otherwise just "contact the groomer".
  const contactHtml = businessPhone
    ? `please call ${groomer} at ${phoneLink}.`
    : `please contact ${groomer} directly.`;
  const contactText = businessPhone
    ? `please call ${info.groomerName} at ${phoneText}.`
    : `please contact ${info.groomerName} directly.`;

  return {
    subject,
    // Plain-text version: no HTML, so no escaping. Links are written out in full.
    // Lines that don't apply (no address / no phone) are null, and the
    // .filter() removes them. "" stays, because those are blank spacer lines.
    text: [
      message,
      "",
      `${labelWhen}: ${when}`,
      `${labelServices}: ${services}`,
      `${labelGroomer}: ${info.groomerName}`,
      businessAddress ? `Where: ${businessAddress}` : null,
      businessAddress ? `Directions: ${maps}` : null,
      businessPhone ? `Phone: ${phoneText}` : null,
      "",
      signOff,
      "",
      `This is an automated message from a no-reply address. Please do not reply. To reschedule or cancel, ${contactText}`,
      info.unsubscribeUrl ? `\nDon't want these reminders? Opt out: ${info.unsubscribeUrl}` : null,
    ]
      .filter((line) => line !== null)
      .join("\n"),
    html: layout({
      preheader: `${escapeHtml(heading)} ${dog}'s grooming appointment is on ${when}.`,
      body,
      // The opt-out link goes on its own line under the contact sentence
      footerNote:
        `To reschedule or cancel, ${contactHtml}` +
        (info.unsubscribeUrl
          ? `<br><br>Don't want these reminders? <a href="${escapeHtml(info.unsubscribeUrl)}" style="color:${MUTED}; text-decoration:underline;">Opt out of these emails</a>`
          : ""),
    }),
  };
}

// ---------------------------------------------------------------------------
// EMAIL #2: the groomer's DAILY SCHEDULE (one email, all appointments)
// Sent once a day by app/api/cron/groomer-digest, not once per appointment.
// The groomer already knows the address, so no map here.
// ---------------------------------------------------------------------------

// One row in the groomer's schedule
export type ScheduleItem = {
  startTime: Date;
  dogName: string;
  clientName: string;
  services: string[];
};

// Short time for the schedule table: "Sat 9:00 a.m."
// The day is included because a 24-hour window can cross midnight.
function formatShortTime(date: Date) {
  return date.toLocaleString("en-CA", {
    timeZone: "America/Edmonton",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

// `day` = which day this schedule is for, shown as e.g. "Sunday, December 6".
export function groomerDigestEmail(groomerName: string, items: ScheduleItem[], day: Date) {
  const dayText = day.toLocaleDateString("en-CA", {
    timeZone: "America/Edmonton",
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  // Earliest appointment first. [...items] makes a copy, so sorting doesn't
  // change the array the caller passed in.
  const sorted = [...items].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  const count = sorted.length;
  // "1 appointment" vs "3 appointments"
  const countText = `${count} appointment${count === 1 ? "" : "s"}`;

  // Build one <tr> per appointment, then join them into one HTML string.
  // Every other row gets a light grey background ("zebra stripes") for readability.
  const rows = sorted
    .map((item, i) => {
      const bg = i % 2 === 0 ? "#ffffff" : "#f9fafb";
      const cell = `padding:10px 8px; border-top:1px solid #e5e7eb; vertical-align:top;`;
      return `
      <tr style="background:${bg};">
        <td style="${cell} font-weight:bold; white-space:nowrap;">${formatShortTime(item.startTime)}</td>
        <td style="${cell}">${escapeHtml(item.dogName)}</td>
        <td style="${cell}">${escapeHtml(item.clientName)}</td>
        <td style="${cell} color:${MUTED};">${escapeHtml(item.services.join(", ") || "Grooming")}</td>
      </tr>`;
    })
    .join("");

  const head = `padding:8px; text-align:left; font-size:12px; color:${MUTED}; text-transform:uppercase;`;
  const body = `
    <h1 style="margin:0 0 12px 0; font-size:20px;">${dayText}: ${countText}</h1>
    <p style="margin:0 0 20px 0;">
      Hi ${escapeHtml(groomerName)}, here's your schedule for ${dayText}:
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px; border-collapse:collapse;">
      <tr>
        <th style="${head}">Time</th>
        <th style="${head}">Dog</th>
        <th style="${head}">Client</th>
        <th style="${head}">Services</th>
      </tr>
      ${rows}
    </table>
  `;

  // Plain-text version: one line per appointment
  const textLines = sorted
    .map((item) =>
      `- ${formatShortTime(item.startTime)}: ${item.dogName} (${item.clientName}), ${item.services.join(", ") || "Grooming"}`
    )
    .join("\n");

  return {
    subject: `Your schedule for ${dayText}: ${countText}`,
    text:
      `Hi ${groomerName}, here's your schedule for ${dayText}:\n\n` +
      `${textLines}\n\n` +
      `This is an automated notification from a no-reply address. Please do not reply.`,
    html: layout({
      subtitle: "Management System", // staff see the app's full name
      // Inbox preview line, e.g. "First up: Biscuit at Sat 9:00 a.m."
      preheader: count
        ? `First up: ${escapeHtml(sorted[0].dogName)} at ${formatShortTime(sorted[0].startTime)}`
        : "No appointments",
      body,
      footerNote: `You're receiving this because you have appointments booked in Groomly.`,
    }),
  };
}
