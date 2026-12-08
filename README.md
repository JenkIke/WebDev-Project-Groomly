This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

### 1. Install Node.js

You need **Node.js 22 or newer** (npm is included). Download it from [nodejs.org](https://nodejs.org), then check your version:

```bash
node -v
```

### 2. Install the dependencies

From the repository root (the folder that contains `package.json`), run:

```bash
npm install
```

This installs everything the project needs, so you don't have to install packages one by one or globally. Run it again after pulling changes that modify `package.json` or `package-lock.json`.

The main packages are:

| Package | Used for |
| --- | --- |
| `next`, `react`, `react-dom` | The app framework |
| `tailwindcss`, `@tailwindcss/turbopack`, `tw-animate-css` | Styling and animations |
| `shadcn`, `@base-ui/react`, `class-variance-authority`, `cn` | UI components in `components/ui` |
| `lucide-react` | Icons |
| `react-day-picker`, `date-fns` | The appointment calendar |
| `nodemailer` | Email reminders through Gmail |
| `typescript`, `eslint` | Type checking and linting |

### 3. Set up the database (Neon + Prisma)

The app stores its data in **Neon**, a hosted PostgreSQL database, and uses **Prisma** to read and write it. The database is already created and shared. You only need to connect to it. You do **not** need a Prisma account.

**Database packages** (already installed by `npm install`):

| Package | Used for |
| --- | --- |
| `prisma`, `@prisma/client` | Prisma ORM and its CLI |
| `@prisma/adapter-neon` | Connects Prisma to Neon |
| `dotenv` | Loads the `.env` file |
| `tsx` | Runs the seed script |
| `bcryptjs`, `@types/bcryptjs` | Password hashing |

If any of these are missing from your `node_modules`, install them (Prisma is pinned to version 7 on purpose):

```bash
npm install @prisma/client@7 @prisma/adapter-neon@7 dotenv bcryptjs
npm install -D prisma@7 tsx @types/bcryptjs
```

**a. Pull the latest code and install**

```bash
git pull
npm install
```

**b. Create your `.env` file**

Create a file named `.env` in the repository root (next to `package.json`) with these two lines. The project owner will send you the values:

```dotenv
DATABASE_URL=
DIRECT_URL=
```

**c. Generate the Prisma client**

```bash
npx prisma generate
```

This creates the folder `lib/generated/prisma`. It is not committed to git, so run it once after cloning and again whenever `prisma/schema.prisma` changes. If VS Code shows `Cannot find module '@/lib/generated/prisma/client'`, run this command, then press `Ctrl+Shift+P` and choose **TypeScript: Restart TS Server**.

**d. Check that it works**

```bash
npx prisma studio
```

Prisma Studio opens at [http://localhost:51212](http://localhost:51212). The first table shown may be `_prisma_migrations`, which is Prisma's own history table. Use the left sidebar to open the real tables: `User`, `Client`, `Dog`, `Service`, `Appointment`, `AppointmentService`, `VisitNote`.

**VS Code:** install the official **Prisma** extension (search "Prisma" in the Extensions tab) for syntax highlighting and formatting of `schema.prisma`.

#### Where things live

| Path | What it is |
| --- | --- |
| `prisma/schema.prisma` | The database tables (the data model) |
| `prisma/migrations/` | History of database changes, committed to git |
| `prisma/seed.ts` | Sample data script |
| `prisma7.config.ts` | Prisma settings (reads `.env`) |
| `lib/db.ts` | The shared database client. Import `prisma` from here in API routes and server code |
| `lib/generated/prisma/` | Auto-generated client (git-ignored, created by `npx prisma generate`) |

#### Changing the database

Only change tables through the schema and migrations. Do not edit tables by hand in the Neon dashboard.

1. Edit `prisma/schema.prisma`.
2. Run `npx prisma migrate dev --name short_description`.
3. Commit the schema **and** the new folder in `prisma/migrations/`.
4. Teammates pull, then run `npx prisma migrate deploy` and `npx prisma generate`.

#### Database commands

| Command | What it does |
| --- | --- |
| `npx prisma generate` | Rebuilds the Prisma client (fresh clone or schema change) |
| `npx prisma studio` | Opens the visual database browser |
| `npx prisma migrate deploy` | Applies migrations pulled from git (safe to run any time) |
| `npx prisma migrate dev --name x` | Creates and applies a new migration after you edit the schema |
| `npx prisma migrate status` | Shows whether the database matches the migrations |
| `npx prisma db seed` | Loads sample data (already done, no need to run it) |

The seeded development login is `admin@groomly.test` / `ChangeMe123!`. This is for development only.

#### Database troubleshooting

| Problem | Fix |
| --- | --- |
| `Cannot find module '@/lib/generated/prisma/client'` | Run `npx prisma generate` |
| `Environment variable not found: DATABASE_URL` (or `DIRECT_URL`) | `.env` is missing, misnamed, or not in the repository root |
| Connection error mentioning `channel_binding` | Delete `&channel_binding=require` from the end of the string |
| The first request is slow after a quiet period | Normal. Neon pauses idle databases and wakes them on the next request |
| `migrate dev` asks to reset the database | Stop and ask the team. Use `migrate deploy` if you only pulled changes |
| Authentication failed | The password changed. Ask the project owner for a fresh string |

### 4. Set up authentication (Auth.js)

Accounts live in the `User` table in Neon, and passwords are stored as bcrypt hashes (never as plain text). A login lasts 8 hours and is extended while you keep using the app. Clicking **Sign out** ends it right away.

**Two access levels.** Each salon has one owner and any number of employees, and **a salon only ever sees its own clients, dogs, services and appointments.**

| Role | How the account is made | Can do |
| --- | --- | --- |
| `ADMIN` (owner) | Signs up at `/signup` (this creates a new salon with the default price list) | Everything below, plus **Services** (`/admin/services`: set prices), **Staff** (`/admin/staff`: add, edit, turn off employees) and **Settings** |
| `STAFF` (employee) | The owner adds them on `/admin/staff` with a name, email and starting password. The employee then logs in at `/login` (they don't use `/signup`) | Dashboard, Appointments (book from the price list), Clients and dogs, visit notes, Reminders. **Can't** change prices, staff or settings |

Employees work on their owner's data: `User.salonOwnerId` points to the owner, and the session's `ownerId` is the owner's id. Owner-only pages are blocked three times: `proxy.ts` redirects employees, the page checks with `requireAdmin()` (`components/admin/OwnerOnly.tsx`), and the API route answers **403** (`requireAdmin()` in `lib/api-helpers.ts`). Turning an employee off locks them out on their next request.

Demo accounts from the seed (`npx prisma db seed --config prisma7.config.ts`), both with password `ChangeMe123!`: `admin@groomly.test` (owner) and `staff@groomly.test` (employee of that salon).

**Authentication packages** (already installed by `npm install`):

| Package | Used for |
| --- | --- |
| `next-auth@beta` | Auth.js v5: login sessions and the `/api/auth` routes (install with the `@beta` tag, since v5 is published as a beta) |
| `zod` | Validating the login and sign-up forms |
| `bcryptjs` | Hashing and checking passwords (installed with the database packages) |

If `next-auth` or `zod` is missing from your `node_modules`, install them:

```bash
npm install next-auth@beta zod
```

**a. Update your database after pulling**

The accounts feature changed the database (every client, dog, service and appointment now has an `ownerId`). After pulling, run:

```bash
git pull
npm install
npx prisma migrate deploy
npx prisma generate
```

**b. Create your `AUTH_SECRET` key**

`AUTH_SECRET` is a random string that Auth.js uses to sign login cookies. There is no website or account to get it from. You generate it yourself in the terminal. This works on Windows PowerShell, macOS and Linux:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copy the line it prints (something like `k3J...=`).

**c. Add it to your `.env` file**

Open the `.env` file in the repository root (the same one that has your database strings) and add one line at the bottom. Your `.env` should now have three values:

```dotenv
DATABASE_URL=
DIRECT_URL=
AUTH_SECRET=paste-the-generated-value-here
```

- Every developer generates **their own** `AUTH_SECRET` for local work. Don't share it, and don't commit `.env` (it is git-ignored).
- The deployed site (Vercel) gets its own different value under **Project Settings > Environment Variables**.
- Restart `npm run dev` after changing `.env`, because Next.js only reads it on startup.
- Optional: add `SIGNUP_CODE=some-phrase` to `.env` and the sign-up page will ask for that invite code. Leave it out for open sign-up.

**d. Test it**

```bash
npm run dev
```

1. Open [http://localhost:3000](http://localhost:3000). You should be sent to `/login` (no sidebar).
2. Sign in with the demo account `admin@groomly.test` / `ChangeMe123!`, or click **Create an account** to make your own.
3. Refresh the page. You should stay signed in.
4. Click **Sign out** at the bottom of the sidebar. You should return to `/login`.

#### Where the auth files live

| Path | What it is |
| --- | --- |
| `proxy.ts` | Sends anyone who isn't signed in to `/login`. It must stay in the project root. On Next.js 15 or older, rename it to `middleware.ts` |
| `lib/auth/auth.ts` | The email and password check against the `User` table |
| `lib/auth/auth.config.ts` | Session length, public pages (`/login`, `/signup`), and role/id in the session |
| `lib/auth/session.ts` | `requireUser()` and `requireAdmin()` for pages |
| `lib/api-helpers.ts` | `requireAccount()` and `requireAdmin()` for API routes (401 / 403) |
| `lib/auth/actions.ts` | The sign-out server action |
| `lib/auth/next-auth.d.ts` | TypeScript types for `session.user.id`, `role` and `ownerId` |
| `lib/default-services.ts` | The starter price list every new account receives |
| `app/api/auth/[...nextauth]/route.ts` | Auth.js endpoints |
| `app/login/`, `app/signup/` | The login and sign-up pages |
| `components/SignOutButton.tsx` | The sign-out button used in `AppSidebar.tsx` |

#### Rule for every API route and page that reads data

Signing in only proves who someone is. Your code has to keep salons apart, so **every database query must filter by `ownerId`** (the salon owner's id, which is also right for employees):

```ts
import { requireAccount, requireAdmin } from "@/lib/api-helpers";
import { prisma } from "@/lib/db";

const auth = await requireAccount(); // or requireAdmin() for owner-only routes (403 for employees)
if ("response" in auth) return auth.response; // 401 JSON

// list
const dogs = await prisma.dog.findMany({ where: { ownerId: auth.ownerId } });

// single record: filter by BOTH id and owner
const dog = await prisma.dog.findFirst({ where: { id, ownerId: auth.ownerId } });

// create: always set the owner yourself
await prisma.dog.create({ data: { ...fields, ownerId: auth.ownerId } });
```

Use `auth.userId` only for "who did this" (e.g. a visit note's author).

Never trust an `ownerId` or `userId` sent from the browser. When you create a dog, check that its `clientId` belongs to the same user.

#### Authentication troubleshooting

| Problem | Fix |
| --- | --- |
| `MissingSecret` error | `AUTH_SECRET` is missing from `.env`, or you didn't restart `npm run dev` |
| You can open pages without logging in | Next.js 15 or older: rename `proxy.ts` to `middleware.ts`. Check with `npm ls next` |
| `Cannot find module 'next-auth'` | Run `npm install` (or `npm install next-auth@beta zod`) |
| `Cannot find module '@/lib/auth/actions'` | Make sure `lib/auth/actions.ts` exists (see the files table above) |
| Redirect loop on `/login` | `/login` and `/signup` must be listed in `PUBLIC_PATHS` in `lib/auth/auth.config.ts` |
| `Unknown argument ownerId` or similar Prisma errors | Run `npx prisma migrate deploy` and `npx prisma generate`, then restart the TS server |
| "Invalid email or password" for a correct login | Emails are stored in lowercase. The account may not exist in your database branch, so run Prisma Studio to check the `User` table |

### 5. Set up email reminders (Gmail)

The app sends two kinds of automatic emails through a shared Gmail account. Gmail can deliver to any address (Gmail, Yahoo, Outlook, Hotmail, school email).

| Email | Sent to | When |
| --- | --- | --- |
| Appointment reminder | The **client** (pet owner), one email per appointment | About 24 hours before the appointment |
| Daily schedule | The **groomer** (the user), one email with all of their appointments | Every night around 11 PM, for the next day |

**Email packages** (already installed by `npm install`):

| Package | Used for |
| --- | --- |
| `nodemailer`, `@types/nodemailer` | Sending email through Gmail |

If they're missing from your `node_modules`, install them:

```bash
npm install nodemailer
npm install -D @types/nodemailer
```

**a. Add the email values to your `.env` file**

Add these lines to the `.env` file in the repository root:

```dotenv
GMAIL_USER=
GMAIL_APP_PASSWORD=
CRON_SECRET=
TEST_EMAIL=
```

| Variable | Where to get it |
| --- | --- |
| `GMAIL_USER` | The shared Gmail address. The project owner will send it to you |
| `GMAIL_APP_PASSWORD` | The 16-character Gmail App Password (not the account password). The project owner will send it to you. Write it without spaces or quotes |
| `CRON_SECRET` | Generate your own with the command below. Letters and numbers only |
| `TEST_EMAIL` | **Your own** email address. Test emails go here, so you never email real clients while testing |

Generate `CRON_SECRET` the same way as `AUTH_SECRET`, but in hex so it only contains letters and numbers:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Restart `npm run dev` after changing `.env`.

**b. Preview and test the emails**

With `npm run dev` running, open these links in your browser. They use **fake data** (a client "Jordan Smith" and a dog "Biscuit") and never touch the database.

| Link | What it does |
| --- | --- |
| [http://localhost:3000/api/dev/email-preview](http://localhost:3000/api/dev/email-preview) | Shows the **client** reminder in the browser. Nothing is sent |
| [http://localhost:3000/api/dev/email-preview?type=groomer](http://localhost:3000/api/dev/email-preview?type=groomer) | Shows the **groomer's** daily schedule in the browser. Nothing is sent |
| [http://localhost:3000/api/dev/email-preview?send=1](http://localhost:3000/api/dev/email-preview?send=1) | **Sends both emails** to your `TEST_EMAIL`, so you can see them in a real inbox |

- Use the first two links while you edit the design: save `lib/email-templates.ts` and refresh the page.
- Use `?send=1` to check the result in a real inbox. Gmail, Yahoo and Outlook display email slightly differently, so check there before you finish. On success the page shows `{ "ok": true, ... }`.
- If the email isn't in your inbox, check the spam folder and mark it as "Not spam".
- To try different fake data (long names, no services, an apostrophe), edit `fakeInfo()` and `fakeSchedule()` in `app/api/dev/email-preview/route.ts`.
- These preview links only work on your computer. They return "Not found" on the deployed site.

**c. Test the real reminder routes (optional)**

The real routes read appointments from the database and are protected by `CRON_SECRET`, so you can't open them as a normal link. Call them from the terminal instead. First, in Prisma Studio, create a `BOOKED` appointment a few hours from now for a client whose email is **your own**.

Windows PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/api/cron/reminders -Headers @{ Authorization = "Bearer your-CRON_SECRET" }
Invoke-RestMethod http://localhost:3000/api/cron/groomer-digest -Headers @{ Authorization = "Bearer your-CRON_SECRET" }
```

macOS / Linux:

```bash
curl -H "Authorization: Bearer your-CRON_SECRET" http://localhost:3000/api/cron/reminders
curl -H "Authorization: Bearer your-CRON_SECRET" http://localhost:3000/api/cron/groomer-digest
```

- `reminders` returns something like `{ "checked": 1, "sent": 1, ... }`. Run it again and it says `checked: 0`, because each appointment is only reminded once. To test again, clear `reminderSentAt` on the appointment in Prisma Studio.
- `groomer-digest` emails every groomer with appointments in the next 24 hours, so it reaches the **real email of that user account** (or the email set on their Settings page). Only run it against test accounts.

#### The Settings page

Each groomer opens **Settings** at the bottom of the sidebar (`/settings`) to set:

| Setting | Used for |
| --- | --- |
| Daily schedule for me (on/off) | Turns the nightly schedule email on or off. On by default |
| Reminder emails to my clients (on/off) | Turns client reminder emails on or off for all of this groomer's clients. On by default |
| Send my schedule to | Where the daily schedule email goes. Empty means the login email |
| Phone number | Country code (default `+1`) and a 10-digit number, shown to clients with tap-to-call. Empty means hidden |
| Address, Postal code | Shown to clients with a **Get directions** button. The postal code (format `A1A 1A1`) is required with an address so Google Maps finds the exact spot |
| Subject, Heading, Message, Sign-off | The wording of the client reminder email. `{client}`, `{dog}` and `{groomer}` fill in automatically. Empty means the default wording |
| Appointment details labels | The words on the left of the details box: "When", "Services", "Groomer" (e.g. "What day", "Your stylist"). Empty means the default |

All phone boxes in the app (Settings and the client form) have a country code box in front, accept 10 digits at most, and add the dashes while you type.

The page has a live preview of the client email that updates while you type. Settings are saved on the `User` row (migrations `user_settings`, `email_opt_in` and `contact_and_email_wording`), so after pulling run `npx prisma migrate deploy` and `npx prisma generate`, then restart `npm run dev`.

#### Testing the emails yourself

There are two test buttons. Both use a made-up appointment (tomorrow at 2 PM, Full Groom and Nail Trim), save nothing to the database, and put **[Test]** at the start of the subject.

| Who | Where | What it does |
| --- | --- | --- |
| Salon owner | **Settings**, bottom card **Test your schedule email** | Sends the salon's own **daily schedule email** (the one sent every night at 11:59 PM) with sample appointments, to **your own inbox only** (your "Send my schedule to" email, or your login email). The client reminder is shown in the live preview on the same page. |
| Developers only | **Reminders** page, the dashed amber **Developer tool** panel | Pick up to 10 of your clients and send each one a test reminder, with their real name, their first dog's name and a working opt-out link. Clients with no email or who opted out can't be picked. |

The developer panel and its route (`/api/dev/test-reminders`) only exist under `npm run dev`. The live site hides the panel and the route returns 404. **Only pick clients whose email is yours** (add a test client with your own email first). Real clients must never get test emails.

Each account can send one test every 30 seconds, so a double click can't use up Gmail's daily limit (about 500 emails).

#### The cancel link

Every client reminder email has a **Can't make it? Cancel this appointment** link. It opens the public `/cancel` page (no login needed), which shows the appointment and a **Yes, cancel this appointment** button. Pressing it sets the appointment to `CANCELLED` (with `cancelledByClient = true`, so staff see **Cancelled by client** on the calendar, the client's visit history and the appointment details) and emails the salon owner (their "Send my schedule to" email, or their login email) so they know the time is free.

- The link is signed with `AUTH_SECRET` (`lib/signed-link.ts`), so changing the id in it makes it invalid, and an opt-out link can't be reused to cancel.
- Opening the link never cancels by itself (email scanners open links automatically). Only the button does.
- Only an upcoming **BOOKED** appointment can be cancelled. Past, completed, no-show or already-cancelled appointments show a "call the salon" message instead.
- `/cancel` is public in `lib/auth/auth.config.ts` and listed in `PUBLIC_PAGES` in `components/AppFrame.tsx`, so it never shows the sidebar.

**Testing the cancel link:**
1. Add a client with **your own email**, add a dog, and book an appointment for them a few days ahead.
2. On **Reminders**, use the Developer tool panel to send that client a test reminder. When the client has an upcoming booking, the test uses the real booking and a **working** cancel link. Clients without one get the made-up appointment and no cancel link.
3. Open the email, click **Cancel this appointment**, then press the button. The page says "Appointment cancelled", the calendar shows it as Cancelled, and the salon email arrives.
4. Opening the link again shows "Appointment cancelled" (it can't cancel twice).

#### Where the email files live

| Path | What it is |
| --- | --- |
| `lib/email.ts` | `sendEmail()`, which connects to Gmail and sends. Server code only, never import it in a `"use client"` file |
| `lib/email-templates.ts` | The design of every email. The address, phone and wording come from each groomer's settings |
| `lib/settings.ts` | The default email wording (`DEFAULT_EMAIL`) and the `{client}`, `{dog}`, `{groomer}` placeholders |
| `app/settings/page.tsx`, `components/settings/SettingsForm.tsx` | The Settings page and its live preview |
| `app/api/settings/route.ts` | `GET` and `PUT` the signed-in groomer's settings |
| `lib/email-images.ts` | The logo and icons, stored as base64 PNGs and attached to each email |
| `lib/cron-auth.ts` | The `CRON_SECRET` check shared by the cron routes |
| `app/api/cron/reminders/route.ts` | Client reminders (runs once a day, see Scheduling) |
| `app/api/cron/groomer-digest/route.ts` | Groomer daily schedule (runs once a day) |
| `app/api/dev/email-preview/route.ts` | The preview and test links above (development only) |
| `components/PhoneInput.tsx` | The country code + phone number box used on every form |
| `app/api/settings/test-email/route.ts` | "Send test email" on the Settings page (to your own inbox only) |
| `app/api/dev/test-reminders/route.ts`, `components/reminders/TestRemindersPanel.tsx` | Developer test reminders on the Reminders page (development only) |
| `lib/test-email-limit.ts` | The one-test-every-30-seconds limit |
| `lib/signed-link.ts` | Signs and checks the opt-out and cancel links |
| `lib/cancel.ts`, `app/cancel/page.tsx`, `app/cancel/actions.ts` | The cancel link, the public `/cancel` page and its button, and the "client cancelled" email to the salon |

#### Scheduling (after deploying)

The emails are sent by **Vercel Cron**, set up in `vercel.json`. Vercel only runs it on the deployed site (never on `localhost`), so test locally with the terminal commands above. Add `GMAIL_USER`, `GMAIL_APP_PASSWORD` and `CRON_SECRET` to Vercel under **Project Settings > Environment Variables** first. When `CRON_SECRET` is set, Vercel sends `Authorization: Bearer <CRON_SECRET>` by itself.

| Job | Route | `vercel.json` schedule (UTC) | Calgary time |
| --- | --- | --- | --- |
| Client reminders | `/api/cron/reminders` | `0 16 * * *` | about 9 AM daily (10 AM in summer). Reminds every appointment in the next 40 hours that hasn't had one, i.e. all of tomorrow |
| Groomer schedule | `/api/cron/groomer-digest` | `0 6 * * *` | about 11 PM daily (midnight in summer). **Once a day only**: running it twice sends the schedule twice |

Vercel's free (Hobby) plan allows each job **once a day** and may start it any time within that hour. To check a run, open the project on Vercel, go to **Settings > Cron Jobs**, and click **Run** or view the logs. A `401` there means `CRON_SECRET` is missing on Vercel.

#### Email troubleshooting

| Problem | Fix |
| --- | --- |
| `Invalid login` or `535` | Wrong `GMAIL_USER` or `GMAIL_APP_PASSWORD`, or `.env` wasn't reloaded. Restart `npm run dev` |
| `Add TEST_EMAIL=... to .env` | `TEST_EMAIL` is missing from `.env`, or you didn't restart `npm run dev` |
| `401 Unauthorized` on a cron route | The `Authorization` header is missing, or doesn't match `CRON_SECRET`. It must be `Bearer ` (with one space) followed by the secret |
| Email lands in spam | Normal for a new sender. Mark it as "Not spam" |
| An image shows as an attachment | Every image in `INLINE_IMAGES` must be used in that email's HTML with `<img src="cid:...">` |
| `Route segment config "runtime" is not compatible` | Don't add `export const runtime` to routes. `cacheComponents` is on in `next.config.ts` |

### 6. Run the development server

```bash
npm run dev
```

### 7. The Appointments page

`/appointments` is a week calendar (6 AM to midnight) with a clients sidebar on the right.

| To do this | Do this |
| --- | --- |
| Book an appointment | Drag a dog from the sidebar onto the calendar. A client with one dog can be dragged as a whole. It books 1 hour at that 15-minute slot |
| Move an appointment | Drag it to another time or day |
| Change its length | Drag its bottom edge |
| Pick services, change status, write notes, delete | Click the appointment |
| Book weeks or months ahead | Click the month title in the toolbar and pick a date |

- Picking services and saving stretches the appointment to their total time (e.g. Full groom = 120 minutes).
- Visit notes (e.g. "found lice behind the ears") are kept in the **Visit history** section on the client's page.
- The dashboard's month calendar shows the same appointments.
- No database migration is needed. It uses the existing `Appointment`, `AppointmentService`, `Service` and `VisitNote` tables.

#### Where the appointment files live

| Path | What it is |
| --- | --- |
| `app/appointments/page.tsx` | The /appointments page |
| `components/appointments/AppointmentsBoard.tsx` | The week calendar: drag to book, move and stretch appointments |
| `components/appointments/week-layout.ts` | Calendar maths: time to pixels, 15-minute snapping, placing overlapping appointments side by side |
| `components/appointments/ClientPanel.tsx` | The clients sidebar |
| `components/appointments/AppointmentDetailSheet.tsx` | The panel that opens when you click an appointment |
| `components/appointments/VisitNotes.tsx` | Adding and deleting visit notes |
| `components/appointments/WeekPicker.tsx` | The month and date picker |
| `components/clients/VisitHistory.tsx` | Visit history on the client's page |
| `app/api/appointments/` | List, book, change and delete appointments, and add or delete notes |
| `app/api/services/route.ts` | The signed-in groomer's price list |
| `app/api/clients/[id]/visits/route.ts` | A client's visit history |
| `lib/booking.ts`, `lib/appointment-pricing.ts` | Shared appointment types and pricing |

#### How AI was used for the Appointments feature

- Claude assisted with these features from my requirements: the files listed above, plus smaller changes to `components/MonthCalender.tsx`, `components/clients/ClientDetail.tsx`, `components/AppHeader.tsx`, `lib/api-client.ts`, `lib/serializers.ts` and `lib/validation.ts`.
- It read the existing code first so the new code follows the team's patterns (the same API helpers, ownership checks and form components).
- It checked the work with the linter and the TypeScript checker.

**How I'm learning the code:**

Claude is teaching me these new concepts, one part at a time. Each part comes with an explanation, links to the documentation, small experiments to try, and a question to answer in my own words. The parts are:

1. **Moving and stretching appointments:** pointer events, why the listeners go on `window`, telling a click from a drag, and turning a mouse position into a day and time.
2. **Placing overlapping appointments side by side:** the interval partitioning approach in `week-layout.ts`.
3. **Keeping each account's data separate in the API:** filtering every query by `ownerId`.
4. **How visit notes reach the client's visit history.**

Documentation I'm using to learn these techniques:

- MDN: HTML Drag and Drop API, and Pointer events
- date-fns and react-day-picker
- React: `useSyncExternalStore`
- Prisma Client and Zod

### Install commands by package

**You don't need these to set up the project**, because `npm install` already installs everything. Use them only if a package is missing or you're rebuilding the setup.

```bash
# shadcn and UI helpers
npm install shadcn @base-ui/react class-variance-authority cn tw-animate-css

# Icons
npm install lucide-react

# Calendar
npm install react-day-picker date-fns

# Framework
npm install next react react-dom

# Authentication
npm install next-auth@beta zod

# Email
npm install nodemailer
npm install -D @types/nodemailer

# Development tools
npm install -D tailwindcss @tailwindcss/turbopack typescript eslint eslint-config-next @types/node @types/react @types/react-dom
```

These commands may install newer versions than the ones the project uses and change `package.json` and `package-lock.json`.

### shadcn components

The components already in `components/ui` (`button`, `calendar`, `input`, `separator`, `sheet`, `sidebar`, `skeleton`, `tooltip`) are part of the repository, so you don't need to add them again.

To add a new component, replace `card` with the one you need:

```bash
npx shadcn@latest add card
```

You don't need to run `shadcn init`, because the project is already configured in `components.json`. If the command asks to overwrite an existing file, answer no unless you mean to replace it. Commit the new files along with any changes to `package.json` and `package-lock.json`.

### Moving from the old `groomly/` folder

The app used to live in `groomly/` and is now at the repository root. If you still have a `groomly/` folder after pulling, move any files of your own out of it (such as uncommitted work or `.env` files), delete it, and run `npm install` from the root.

### Hydration warnings from browser extensions

Extensions such as Grammarly can cause a hydration mismatch error that mentions attributes on `<body>`. To check whether an extension is the cause, open the site in a private window with extensions turned off.

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
