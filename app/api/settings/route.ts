/*
 * File: app/api/settings/route.ts
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: REST endpoint for the signed-in groomer's own settings (the
 * /settings page): the on/off switches for the daily schedule and client
 * reminder emails, the notification email, phone, address and email wording.
 * GET returns them, along with the login email and name the page uses for
 * hints and the email preview. PUT replaces every setting with the JSON body
 * after checking it with settingsInputSchema. Settings live on
 * the User row, and both methods only ever read or write the signed-in
 * user's own row. Empty fields are stored as null, which means "use the
 * default". Responses: 200 with the settings, 400 invalid input, 401 signed out.
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { settingsInputSchema } from "@/lib/validation";
import { normalizePhone } from "@/lib/clients";
import { jsonError, parseBody, requireAdmin, serverError } from "@/lib/api-helpers";
import { settingsFromRow, type SettingsRow } from "@/lib/settings";

// Only these columns are read, so the password hash never leaves the database
const SETTINGS_COLUMNS = {
  name: true,
  email: true,
  scheduleEmailsEnabled: true,
  clientRemindersEnabled: true,
  notificationEmail: true,
  businessPhone: true,
  businessPhoneCountryCode: true,
  businessAddress: true,
  businessPostalCode: true,
  emailSubject: true,
  emailMessage: true,
  emailSignOff: true,
  emailHeading: true,
  emailLabelWhen: true,
  emailLabelServices: true,
  emailLabelGroomer: true,
} as const;

/** Database row → JSON for the page. null becomes "" so form inputs always get a string. */
function toSettingsJson(row: SettingsRow & { name: string; email: string }) {
  const settings = settingsFromRow(row);
  // The login email and name aren't editable here. The page shows them as
  // hints ("leave empty to use ...") and in the email preview.
  return { settings, account: { name: row.name, email: row.email } };
}

// ---------------------------------------------------------------------------
// GET /api/settings
// ---------------------------------------------------------------------------

export async function GET() {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  try {
    const row = await prisma.user.findUnique({ where: { id: auth.userId }, select: SETTINGS_COLUMNS });
    // The account was deleted while still signed in
    if (!row) return jsonError(401, "You need to sign in.");
    return NextResponse.json(toSettingsJson(row));
  } catch (error) {
    return serverError("GET /api/settings", error);
  }
}

// ---------------------------------------------------------------------------
// PUT /api/settings
// ---------------------------------------------------------------------------

export async function PUT(request: Request) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, settingsInputSchema);
  if ("response" in parsed) return parsed.response;
  const input = parsed.data;

  // "" → null, so an empty field means "not set, use the default"
  const orNull = (value: string) => (value === "" ? null : value);

  try {
    const row = await prisma.user.update({
      where: { id: auth.userId }, // only ever the signed-in user's own row
      data: {
        scheduleEmailsEnabled: input.scheduleEmailsEnabled,
        clientRemindersEnabled: input.clientRemindersEnabled,
        notificationEmail: orNull(input.notificationEmail.toLowerCase()),
        businessPhone: orNull(normalizePhone(input.businessPhone)), // digits only
        businessPhoneCountryCode: input.businessPhoneCountryCode, // always set, default "1"
        businessAddress: orNull(input.businessAddress),
        businessPostalCode: orNull(input.businessPostalCode), // "T2M 0L4"
        emailSubject: orNull(input.emailSubject),
        emailMessage: orNull(input.emailMessage),
        emailSignOff: orNull(input.emailSignOff),
        emailHeading: orNull(input.emailHeading),
        emailLabelWhen: orNull(input.emailLabelWhen),
        emailLabelServices: orNull(input.emailLabelServices),
        emailLabelGroomer: orNull(input.emailLabelGroomer),
      },
      select: SETTINGS_COLUMNS,
    });
    return NextResponse.json(toSettingsJson(row));
  } catch (error) {
    return serverError("PUT /api/settings", error);
  }
}
