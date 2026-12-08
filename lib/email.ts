// File: lib/email.ts
// Author: Harderick Dhillon (STAX OVERFLOWERS)
// Date: 2026-12-05
//
// Sends email through Gmail's SMTP server using Nodemailer.
// Gmail delivers to ANY address (gmail, yahoo, outlook, hotmail, school...).
//
// IMPORTANT: Server-only. Import this from API routes / server actions, never from a
// "use client" component, or the browser would try to load the password.
import nodemailer from "nodemailer";
import { INLINE_IMAGES } from "@/lib/email-images";

// A "transporter" is a reusable connection to Gmail's mail server.
// It is created once when this file first loads, then reused for every email.
const transporter = nodemailer.createTransport({
    service: "gmail", // shortcut for host smtp.gmail.com, port 465, secure
    auth: {
        user: process.env.GMAIL_USER,         // the Gmail address that sends
        pass: process.env.GMAIL_APP_PASSWORD, // the 16-char App Password, NOT the real password
    },
});

// What every email needs. TypeScript errors if a caller forgets one.
type SendEmailArgs = {
    to: string;      // who receives it
    subject: string; // the subject line
    html: string;    // the styled version most inboxes show
    text: string;    // plain-text fallback (some apps only show this; also helps avoid spam)
    // Optional one-click unsubscribe link (lib/unsubscribe.ts). When given,
    // Gmail, Yahoo and others can show their own "Unsubscribe" button.
    oneClickUnsubscribeUrl?: string;
};

// The one function the rest of the app uses to send mail.
// It returns a Promise: `await` it, and wrap it in try/catch, because it
// throws if Gmail rejects the login or the address is invalid.
export async function sendEmail({to, subject, html, text, oneClickUnsubscribeUrl}: SendEmailArgs){
    return transporter.sendMail({
        // Display name + the real sending address. Must be your Gmail address,
        // otherwise Gmail rewrites it or the email looks like spam.
        from: `"Groomly" <${process.env.GMAIL_USER}>`,
        to,
        subject,
        // Standard email headers for unsubscribing (RFC 8058). The inbox's own
        // "Unsubscribe" button sends a POST to this URL (app/api/unsubscribe).
        headers: oneClickUnsubscribeUrl
            ? {
                "List-Unsubscribe": `<${oneClickUnsubscribeUrl}>`,
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            }
            : undefined,
        html,
        text,
        // The logo and icons travel INSIDE the email as "inline attachments".
        // The HTML shows them with <img src="cid:...">. See lib/email-images.ts
        // for why.
        // .filter() keeps ONLY the images this email's HTML actually uses.
        // If an image is attached but never shown (e.g. the map pin in the
        // groomer email, which has no directions button), Gmail lists it as a
        // regular attachment at the bottom of the email.
        // .map() then turns each remaining image into an attachment.
        attachments: INLINE_IMAGES.filter((img) => html.includes(`cid:${img.cid}`)).map((img) => ({
            filename: img.filename,
            content: Buffer.from(img.base64, "base64"), // turn the text back into image bytes
            cid: img.cid,
        })),
    });
}
