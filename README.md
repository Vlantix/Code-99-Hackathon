<a href="https://demo-nextjs-with-supabase.vercel.app/">
  <img alt="Next.js and Supabase Starter Kit - the fastest way to build apps with Next.js and Supabase" src="https://demo-nextjs-with-supabase.vercel.app/opengraph-image.png">
  <h1 align="center">Next.js and Supabase Starter Kit</h1>
</a>

<p align="center">
 The fastest way to build apps with Next.js and Supabase
</p>

<p align="center">
  <a href="#features"><strong>Features</strong></a> ·
  <a href="#demo"><strong>Demo</strong></a> ·
  <a href="#deploy-to-vercel"><strong>Deploy to Vercel</strong></a> ·
  <a href="#clone-and-run-locally"><strong>Clone and run locally</strong></a> ·
  <a href="#feedback-and-issues"><strong>Feedback and issues</strong></a>
  <a href="#more-supabase-examples"><strong>More Examples</strong></a>
</p>
<br/>

## Features

- Works across the entire [Next.js](https://nextjs.org) stack
  - App Router
  - Pages Router
  - Proxy
  - Client
  - Server
  - It just works!
- supabase-ssr. A package to configure Supabase Auth to use cookies
- Password-based authentication block installed via the [Supabase UI Library](https://supabase.com/ui/docs/nextjs/password-based-auth)
- Styling with [Tailwind CSS](https://tailwindcss.com)
- Components with [shadcn/ui](https://ui.shadcn.com/)
- Optional deployment with [Supabase Vercel Integration and Vercel deploy](#deploy-your-own)
  - Environment variables automatically assigned to Vercel project

## Demo

You can view a fully working demo at [demo-nextjs-with-supabase.vercel.app](https://demo-nextjs-with-supabase.vercel.app/).

## Deploy to Vercel

Vercel deployment will guide you through creating a Supabase account and project.

After installation of the Supabase integration, all relevant environment variables will be assigned to the project so the deployment is fully functioning.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvercel%2Fnext.js%2Ftree%2Fcanary%2Fexamples%2Fwith-supabase&project-name=nextjs-with-supabase&repository-name=nextjs-with-supabase&demo-title=nextjs-with-supabase&demo-description=This+starter+configures+Supabase+Auth+to+use+cookies%2C+making+the+user%27s+session+available+throughout+the+entire+Next.js+app+-+Client+Components%2C+Server+Components%2C+Route+Handlers%2C+Server+Actions+and+Middleware.&demo-url=https%3A%2F%2Fdemo-nextjs-with-supabase.vercel.app%2F&external-id=https%3A%2F%2Fgithub.com%2Fvercel%2Fnext.js%2Ftree%2Fcanary%2Fexamples%2Fwith-supabase&demo-image=https%3A%2F%2Fdemo-nextjs-with-supabase.vercel.app%2Fopengraph-image.png)

The above will also clone the Starter kit to your GitHub, you can clone that locally and develop locally.

If you wish to just develop locally and not deploy to Vercel, [follow the steps below](#clone-and-run-locally).

## Clone and run locally

1. You'll first need a Supabase project which can be made [via the Supabase dashboard](https://database.new)

2. Create a Next.js app using the Supabase Starter template npx command

   ```bash
   npx create-next-app --example with-supabase with-supabase-app
   ```

   ```bash
   yarn create next-app --example with-supabase with-supabase-app
   ```

   ```bash
   pnpm create next-app --example with-supabase with-supabase-app
   ```

3. Use `cd` to change into the app's directory

   ```bash
   cd with-supabase-app
   ```

4. Rename `.env.example` to `.env.local` and update the following:

```env
NEXT_PUBLIC_SUPABASE_URL=[INSERT SUPABASE PROJECT URL]
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=[INSERT SUPABASE PROJECT API PUBLISHABLE OR ANON KEY]
```

> [!NOTE]
> This example uses `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, which refers to Supabase's new **publishable** key format.
> Both legacy **anon** keys and new **publishable** keys can be used with this variable name during the transition period. Supabase's dashboard may show `NEXT_PUBLIC_SUPABASE_ANON_KEY`; its value can be used in this example.
> See the [full announcement](https://github.com/orgs/supabase/discussions/29260) for more information.

Both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` can be found in [your Supabase project's API settings](https://supabase.com/dashboard/project/_?showConnect=true)

5. You can now run the Next.js local development server:

   ```bash
   npm run dev
   ```

   The starter kit should now be running on [localhost:3000](http://localhost:3000/).

6. This template comes with the default shadcn/ui style initialized. If you instead want other ui.shadcn styles, delete `components.json` and [re-install shadcn/ui](https://ui.shadcn.com/docs/installation/next)

> Check out [the docs for Local Development](https://supabase.com/docs/guides/getting-started/local-development) to also run Supabase locally.

## Feedback and issues

Please file feedback and issues over on the [Supabase GitHub org](https://github.com/supabase/supabase/issues/new/choose).

## More Supabase examples

- [Next.js Subscription Payments Starter](https://github.com/vercel/nextjs-subscription-payments)
- [Cookie-based Auth and the Next.js 13 App Router (free course)](https://youtube.com/playlist?list=PL5S4mPUpp4OtMhpnp93EFSo42iQ40XjbF)
- [Supabase Auth and the Supabase Next.js 13 App Router](https://github.com/supabase/supabase/tree/master/examples/auth/nextjs)

## eSumbong Supabase backend

The database schema and row-level security policies are in
`supabase/migrations/20261125140000_civiclink_core.sql` and
`supabase/migrations/20261125145000_barangay_role_access.sql`. Apply the
migrations in timestamp order for a new project. If the initial and role-access
migrations were already applied, apply
`supabase/migrations/20261125234200_backfill_missing_auth_profiles.sql` when
needed, followed by
`supabase/migrations/20261126002500_citizen_only_report_creation.sql` and
`supabase/migrations/20261126030000_restrict_profile_fields.sql`.

The migration creates profiles from Supabase Auth users, civic reports and
evidence, comments, status updates, votes, community posts and media,
announcements, and notifications. It also creates private
`complaint-evidence` and `community-media` Storage buckets.
The profile backfill migration repairs accounts that existed before profile
creation was configured; repaired profiles receive the least-privileged
`citizen` role.
Row-level security is enabled for every application table. Residents can read
citywide reports, barangay officials can manage reports in their assigned
barangay, and administrators can manage reports. Only citizen accounts can
create reports. The report form obtains active barangays from
`GET /api/barangays` and submits authenticated reports through
`POST /api/reports`; evidence is limited to five JPG, PNG, or WEBP files, 10 MB
per image and 20 MB total.

New public sign-ups always receive the `citizen` role; the sign-up page does not
offer staff roles. Add active barangays in `public.barangays` if migration
backfill did not populate them:

```sql
insert into public.barangays (name, city)
values ('Barangay Name', 'City Name')
on conflict (name) do update
set city = excluded.city,
    is_active = true;
```

The migration maps existing `government` profiles to `barangay_official` only
when their barangay value matches a backfilled barangay; unassigned legacy
government profiles become residents and must be reassigned by an administrator.
Administrators assign staff roles and barangays from a trusted administrative
session or the Supabase SQL Editor. To bootstrap the first administrator,
register the account, then run this once in the SQL Editor, replacing the UUID
with that account's Auth user ID:

```sql
update public.profiles
set role = 'admin'
where id = 'AUTH-USER-UUID';
```

To assign a barangay official, first look up the barangay ID, then set the
profile's role and barangay assignment as an administrator:

```sql
update public.profiles
set role = 'barangay_official',
    barangay_id = (
      select id from public.barangays where name = 'Barangay Name'
    )
where id = 'AUTH-USER-UUID';
```

Do not expose staff role assignment through public sign-up or client-controlled
metadata. The profile trigger and row-level security policies reject
self-promotion and self-assignment.

Application hardening: baseline security headers are set in `next.config.ts`
(CSP, HSTS in production, `X-Content-Type-Options`, `X-Frame-Options`,
`Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`). The
proxy verifies sessions with `getUser()`, checks staff roles for privileged
routes, excludes `/api/*` so API routes return JSON errors, and fails closed
when Supabase environment variables are missing. Auth redirects are restricted
to same-origin paths, auth errors use fixed messages, and report uploads
validate image signatures and apply a best-effort per-process submission
throttle. Dependencies are pinned to the versions in `package-lock.json`.

### Staff account management

Administrators can create Barangay Official accounts from **Government → Staff
Accounts** (`/government?tab=staff`). The form posts to `POST /api/admin/staff`;
the route verifies the caller's `admin` role with the cookie-based client before
using a server-only Supabase client to create the Auth user, assign
`role = 'barangay_official'`, and set their `barangay_id`.

**No email is required.** The server generates a strong temporary password,
marks the email as confirmed, and returns the credentials once for the admin to
hand over in person. `user_metadata.must_change_password` makes the proxy send
the official to `/auth/update-password` on their first protected page; the form
clears the flag after they set their own password. The **Reset password** button
in the staff table generates a new one-time password the same way.

The same tab has an **Add a barangay** form backed by
`POST /api/admin/barangays`. It inserts an active row into `public.barangays`
using the verified administrator's own session, so the existing RLS policy
`Admins have full barangay access` authorizes the insert. No service-role table
grant is needed, and the new barangay immediately appears in the assignment
dropdowns. Names must be unique.

Creating and resetting staff accounts still requires `SUPABASE_SERVICE_ROLE_KEY`
in the server environment (never in a `NEXT_PUBLIC_*` variable) for Supabase
Auth admin operations. Without the key, the panel returns a configuration error
instead of creating unprivileged orphan accounts. The older
`20261126040000_service_role_staff_grants.sql` migration is no longer required
by these flows; applying it is harmless. Keep **Secure password change** off
under Authentication → Providers → Email in Supabase; when enabled, Supabase
demands an email OTP even for a signed-in password change, which would break the
no-email flow.

If you are running Supabase without outbound email, also turn **Confirm email**
off under Authentication → Providers → Email so citizen sign-ups can log in
immediately. Setting a Site URL is still useful for Auth callbacks and future
email/OAuth features: in the Supabase dashboard open **Authentication → URL
Configuration → Site URL**, set it to `http://localhost:3000` for local
development (or your deployed origin), and click **Save**. Under **Redirect
URLs**, click **Add URL** and add `http://localhost:3000/auth/confirm` (plus the
deployed equivalent). None of these URLs are needed for staff creation itself.

### Barangay assignment

Residents pick their own barangay — at sign-up or from the card on `/dashboard` —
by choosing from the active list or tapping **Use my location**, which selects the
nearest barangay that has coordinates. The choice only decides which desk handles
their reports; it grants no privileges.

Barangay officials never self-assign. An administrator sets the barangay when
creating the account, or changes it from the dropdown in **Government → Staff
Accounts**. Officials without an assignment see an "awaiting assignment" notice
instead of an empty queue.

Apply `supabase/migrations/20261130120000_barangay_geo_and_self_assignment.sql`
to add `latitude`/`longitude` to `public.barangays`, allow residents to set their
own barangay, and let the sign-up page list active barangays anonymously.

**Coordinates are detected automatically.** Adding a barangay geocodes its name
and city and stores the result, so nobody has to pin barangays by hand. Barangays
created before this existed are filled in with one click: **Government → Staff
Accounts → Detect missing locations**, which works through them a few at a time
and reports any it could not find. **Use my location** / **Set location** remain
available when an exact pin is wanted.

Geocoding calls Google's Geocoding API when `GOOGLE_MAPS_API_KEY` is set, and the
free OpenStreetMap Nominatim service otherwise. OpenStreetMap does not cover every
Philippine barangay, and a name it cannot confirm is left empty rather than
filled with a wrong pin — a Google key is therefore recommended for production.
With either provider, results outside the Philippines or belonging to another
city are rejected, so a stray match cannot silently move a barangay.

Role boundaries (least privilege):

- **Residents (`citizen`):** submit reports, read the citywide public feed,
  comment and vote. They cannot open staff panels, create accounts, or change
  any role or barangay assignment.
- **Barangay officials (`barangay_official`):** manage reports only in their
  assigned barangay. Scoping is enforced by the proxy, the API, and RLS — not
  just the UI.
- **Administrators (`admin`):** full access to profiles, barangays, departments,
  and all reports. Admin accounts are bootstrapped in SQL and cannot be
  demoted from the staff panel.

The report API currently stores the suggested category with normal priority and
pending status. AI classification, duplicate matching, and automated department
routing are not implemented by this migration. The government response
dashboard and review pages still display sample records; their UI actions are
not yet connected to database mutations. Supabase row-level security remains
the authorization boundary for any future data-backed dashboard work.

## AI triage (Google Gemini)

Every incoming report runs through a Gemini pipeline before it reaches a barangay queue:

1. **Classification** — one of the ten complaint categories, urgency (`critical` / `high` / `normal` / `low`), the responsible committee, a calibrated confidence score, and the detected language (Hiligaynon, Filipino, English or mixed).
2. **Confidence gate** — anything below `0.75` is stored as `in_review` and shows the **Needs Manual Review** flag in triage.
3. **Duplicate grouping** — the report is embedded with `gemini-embedding-001` and compared (cosine similarity) with open master tickets in the same barangay. A match at or above `AI_DUPLICATE_THRESHOLD` (default `0.86`) is merged under the existing ticket.
4. **Reply draft** — a reply in the resident's detected language is saved with the report, and **Regenerate Draft** in the triage pane asks Gemini for another version.

Server-side configuration in `.env.local`:

```bash
GEMINI_API_KEY=...                        # https://aistudio.google.com/apikey
GEMINI_MODEL=gemini-flash-lite-latest     # optional override
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
AI_DUPLICATE_THRESHOLD=0.86               # optional, 0.00-1.00
```

Phone numbers, e-mail addresses and long digit strings are masked before any text leaves the server. Without a key the app still works: intake keeps the resident's category hint, urgency `normal`, the canned sample values in **Simulate Report**, and the template reply. The pipeline lives in `lib/ai/`; its routes are `POST /api/reports`, `POST /api/reports/simulate` and `POST /api/reports/[id]/reply-draft`.

## eSumbong design system

The shared UI follows the attached civic-tech visual language: 8px spacing,
12px/16px corners, accessible contrast, and semantic colors. Use the `civic-*`
Tailwind colors for triage states rather than introducing ad-hoc colors:

| Token | Color | Use |
| --- | --- | --- |
| `civic-navy` | `#1E3A8A` | Headers and authority |
| `civic-action` | `#2563EB` | Primary actions and routine reports |
| `civic-emergency` | `#DC2626` | Critical urgency |
| `civic-warning` | `#D97706` | High urgency and human review |
| `civic-approved` | `#059669` | Approved and resolved states |
| `civic-ink` | `#0F172A` | Primary text |

Use Plus Jakarta Sans for headings, Inter for body text, and JetBrains Mono for
ticket IDs and technical values. Shared buttons, badges, cards, and triage
components provide the standard radii, focus indicators, and semantic styling.

## Philippine ID face comparison (identity check)

Signed-in users can open **Verify identity** (`/identity`) and upload a
Philippine National ID or driver's license plus a current selfie. The server
sends both images to Amazon Rekognition for face detection and comparison.
Images are not saved by this application and the comparison result is not
stored.

Configure `AWS_REGION` on the server and provide AWS credentials through the
standard AWS SDK credential chain (for example an IAM role in production). The
AWS identity needs `rekognition:DetectFaces` and `rekognition:CompareFaces`.
Keep AWS credentials server-side; never use `NEXT_PUBLIC_` variables for them.
Without `AWS_REGION` the endpoint answers `503` and the page explains that
verification is not configured yet.

For email confirmation to continue to the ID check, add the local and deployed
`/auth/confirm` URLs to the Supabase Auth URL Configuration redirect allow list
(`/auth/confirm?next=/identity` is the sign-up redirect).

The flow compares still images at a 90% similarity threshold. It does not check
whether an ID is genuine, valid, or unexpired, and it does not perform a
liveness check or create a reviewer queue. A similarity result must not be used
by itself to approve or reject an identity. AWS describes face comparison as
probabilistic and recommends human review when decisions affect access to
services: [CompareFaces documentation](https://docs.aws.amazon.com/rekognition/latest/APIReference/API_CompareFaces.html).

Sign-up also captures the resident's location: `SignupLocationPicker` uses the
device GPS or the map picker and stores `location_latitude`,
`location_longitude`, `location_accuracy_meters` and `location_source` in the
user metadata alongside `full_name` and `barangay_id`.
