<p align="center">
  <a href="https://esumbong.me">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./public/esumbong-logo-reverse.png">
      <source media="(prefers-color-scheme: light)" srcset="./public/esumbong-logo.png">
      <img src="./public/esumbong-logo.png" alt="eSumbong — Community Reporting Platform" width="360">
    </picture>
  </a>
</p>
 
<h1 align="center">eSumbong</h1>
 
<p align="center">
  <strong>Make your street a better place to live.</strong><br>
  AI-powered community reporting that connects residents with their barangay — from your street to the right desk.
</p>
 
<p align="center">
  <a href="https://esumbong.me"><strong>Live site</strong></a> ·
  <a href="#how-it-works"><strong>How it works</strong></a> ·
  <a href="#features"><strong>Features</strong></a> ·
  <a href="#tech-stack"><strong>Tech stack</strong></a> ·
  <a href="#getting-started"><strong>Getting started</strong></a> ·
  <a href="#security"><strong>Security</strong></a>
</p>
 
---
 
## Table of contents
 
- [About](#about)
- [How it works](#how-it-works)
- [What you can report](#what-you-can-report)
- [Features](#features)
- [Roles and access](#roles-and-access)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database setup](#database-setup)
- [Admin and staff setup](#admin-and-staff-setup)
- [AI triage](#ai-triage-google-gemini)
- [Identity check](#identity-check-amazon-rekognition)
- [Security](#security)
- [Design system](#design-system)
- [Project status and limitations](#project-status-and-limitations)
- [Team](#team)
 
---
 
## About
 
**eSumbong** (*sumbong* — Filipino for "complaint" or "report") is a civic-tech platform built for the **Code-99 Hackathon**. Residents report local problems with a photo and a map pin; their barangay team receives the details, acts on them, and posts updates the resident can follow through to resolution.
 
- **Free for residents**
- **One clear record** for every concern
- **Local updates** from the desk that actually responds
- **42,022 barangays** mapped nationwide
 
---
 
## How it works
 
| Step | What happens |
| --- | --- |
| **01 · Show what happened** | Add a short description, a photo, and the exact place on the map. |
| **02 · It reaches the right desk** | AI triage classifies the report and routes it to the resident's barangay team. |
| **03 · Follow the response** | Track updates from first review through resolution. |
 
---
 
## What you can report
 
If it affects your neighborhood, report it:
 
🌊 Flooding · 🛣️ Road damage · 💡 Streetlights · 🗑️ Waste collection · 🚰 Water service · 🚨 Public safety
 
---
 
## Features
 
**For residents**
- Report submission with up to 5 photos (JPG/PNG/WEBP, 10 MB each, 20 MB total)
- Barangay selection at sign-up or via **Use my location** (nearest barangay with coordinates)
- Citywide public feed with comments and votes
- Report status tracking and notifications
- Optional identity check (ID + selfie face comparison)
 
**For barangay officials**
- Report queue scoped to their assigned barangay
- AI triage pane with urgency, confidence, duplicate grouping, and reply drafts
- **Needs Manual Review** flag for low-confidence classifications
 
**For administrators**
- Staff account creation with no email required (one-time temporary passwords)
- Password resets for staff
- Barangay management with automatic geocoding
- **Detect missing locations** bulk tool for older barangays
 
---
 
## Roles and access
 
Least privilege is enforced in three layers: the proxy, the API, and Supabase row-level security (RLS) — not just the UI.
 
| Role | Can do | Cannot do |
| --- | --- | --- |
| `citizen` | Submit reports, read the citywide feed, comment, vote, pick own barangay | Open staff panels, create accounts, change roles |
| `barangay_official` | Manage reports in their assigned barangay only | Self-assign a barangay, access other barangays |
| `admin` | Full access to profiles, barangays, departments, all reports | Be demoted from the staff panel |
 
New public sign-ups always receive `citizen`. Staff roles are never available through sign-up or client-controlled metadata.
 
---
 
## Tech stack
 
| Layer | Technology |
| --- | --- |
| Framework | [Next.js](https://nextjs.org) (App Router) |
| Backend / DB / Auth / Storage | [Supabase](https://supabase.com) (Postgres + RLS, `@supabase/ssr` cookie auth) |
| UI | [Tailwind CSS](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) |
| AI | Google Gemini (classification, embeddings, reply drafts) |
| Identity check | Amazon Rekognition |
| Geocoding | Google Geocoding API, fallback OpenStreetMap Nominatim |
| Hosting | Vercel |
 
---
 
## Getting started
 
### Prerequisites
 
- Node.js and npm
- A [Supabase project](https://database.new)
 
### Install and run
 
```bash
git clone https://github.com/yourstrulyazrael/Code-99-Hackathon.git
cd Code-99-Hackathon
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev
```
 
The app runs at [http://localhost:3000](http://localhost:3000).
 
---
 
## Environment variables
 
```env
# Supabase (public)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=      # publishable or legacy anon key
 
# Supabase (server only — never prefix with NEXT_PUBLIC_)
SUPABASE_SERVICE_ROLE_KEY=                 # required for staff account creation/reset
 
# AI triage (optional — app works without it)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-flash-lite-latest
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
AI_DUPLICATE_THRESHOLD=0.86
 
# Geocoding (optional — falls back to OpenStreetMap)
GOOGLE_MAPS_API_KEY=
 
# Identity check (optional — endpoint returns 503 without it)
AWS_REGION=
```
 
AWS credentials come from the standard AWS SDK credential chain (e.g. an IAM role in production).
 
---
 
## Database setup
 
Apply migrations in `supabase/migrations/` in timestamp order:
 
| Migration | Purpose |
| --- | --- |
| `20261125140000_civiclink_core.sql` | Core schema, RLS, storage buckets |
| `20261125145000_barangay_role_access.sql` | Barangay-scoped role access |
| `20261125234200_backfill_missing_auth_profiles.sql` | Repairs pre-existing accounts (as `citizen`) |
| `20261126002500_citizen_only_report_creation.sql` | Only citizens can create reports |
| `20261126030000_restrict_profile_fields.sql` | Locks down profile fields |
| `20261130120000_barangay_geo_and_self_assignment.sql` | Barangay coordinates + resident self-assignment |
 
`20261126040000_service_role_staff_grants.sql` is no longer required; applying it is harmless.
 
The schema covers profiles, civic reports and evidence, comments, status updates, votes, community posts and media, announcements, and notifications, plus private `complaint-evidence` and `community-media` storage buckets.
 
### Supabase Auth settings
 
- **Authentication → Providers → Email:** turn **Secure password change** off (it breaks the no-email staff flow). Turn **Confirm email** off if running without outbound email.
- **Authentication → URL Configuration:** set **Site URL** to `http://localhost:3000` (or your deployed origin) and add `/auth/confirm` to **Redirect URLs** for both local and deployed origins.
 
---
 
## Admin and staff setup
 
**1. Bootstrap the first admin.** Register the account, then run once in the SQL Editor:
 
```sql
update public.profiles
set role = 'admin'
where id = 'AUTH-USER-UUID';
```
 
**2. Add barangays** from **Government → Staff Accounts → Add a barangay**, or via SQL:
 
```sql
insert into public.barangays (name, city)
values ('Barangay Name', 'City Name')
on conflict (name) do update
set city = excluded.city, is_active = true;
```
 
**3. Create barangay officials** from **Government → Staff Accounts** (`/government?tab=staff`). The server generates a temporary password, confirms the email, and shows the credentials once for in-person handover. Officials are forced to set their own password on first login.
 
---
 
## AI triage (Google Gemini)
 
Every incoming report runs through a pipeline in `lib/ai/` before reaching a barangay queue:
 
1. **Classification** — one of ten categories, urgency (`critical` / `high` / `normal` / `low`), responsible committee, confidence score, and language (Hiligaynon, Filipino, English, or mixed).
2. **Confidence gate** — below `0.75` is stored as `in_review` with a **Needs Manual Review** flag.
3. **Duplicate grouping** — embedded with `gemini-embedding-001` and compared by cosine similarity against open tickets in the same barangay; matches ≥ `AI_DUPLICATE_THRESHOLD` merge under the existing ticket.
4. **Reply draft** — a reply in the resident's language, regenerable from the triage pane.
 
Phone numbers, emails, and long digit strings are masked before text leaves the server. Without a key, the app falls back to the resident's category hint, `normal` urgency, and a template reply.
 
**Routes:** `POST /api/reports` · `POST /api/reports/simulate` · `POST /api/reports/[id]/reply-draft`
 
---
 
## Identity check (Amazon Rekognition)
 
Signed-in users can open `/identity` and upload a Philippine National ID or driver's license plus a selfie. Rekognition compares faces at a 90% similarity threshold. Images and results are **not stored**.
 
> ⚠️ This does not verify that an ID is genuine or valid, and has no liveness check. A similarity result should never approve or reject an identity on its own — see AWS's [CompareFaces guidance](https://docs.aws.amazon.com/rekognition/latest/APIReference/API_CompareFaces.html).
 
---
 
## Security
 
- RLS enabled on every application table; profile triggers reject self-promotion and self-assignment
- Security headers in `next.config.ts`: CSP, HSTS (production), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`
- Proxy verifies sessions with `getUser()`, checks staff roles on privileged routes, and fails closed when Supabase env vars are missing
- Same-origin-only auth redirects; fixed auth error messages
- Upload validation by image signature, plus a per-process submission throttle
- Service-role key kept server-side only
- Dependencies pinned via `package-lock.json`
 
---
 
## Design system
 
8px spacing, 12px/16px corners, accessible contrast, semantic colors.
 
| Token | Color | Use |
| --- | --- | --- |
| `civic-navy` | `#1E3A8A` | Headers and authority |
| `civic-action` | `#2563EB` | Primary actions, routine reports |
| `civic-emergency` | `#DC2626` | Critical urgency |
| `civic-warning` | `#D97706` | High urgency, human review |
| `civic-approved` | `#059669` | Approved / resolved |
| `civic-ink` | `#0F172A` | Primary text |
 
**Fonts:** Plus Jakarta Sans (headings), Inter (body), JetBrains Mono (ticket IDs and technical values).
 
---
 
## Project status and limitations
 
- Automated department routing is not yet implemented.
- Parts of the government response dashboard and review pages still show sample records; some UI actions are not yet wired to database mutations.
- OpenStreetMap doesn't cover every Philippine barangay — a Google Maps key is recommended for production.
- Submission throttling is per-process (best effort), not distributed.
 
---
 
## Team
 
Built for the **Code-99 Hackathon**.
 
| Name | Role |
| --- | --- |
| _TBA_ | _TBA_ |
 
---
 
<p align="center">© 2026 eSumbong · For stronger neighborhoods.</p>
 