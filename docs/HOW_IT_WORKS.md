# How MeetMind Works

## Overview

MeetMind is a multi-tenant B2B SaaS app. Each customer company is an
"organization." Meeting transcripts from Google Meet get turned into AI
summaries with extracted tasks, and organization members can ask an AI
assistant questions about past meetings. A separate, embeddable public
widget (not built yet) will let organizations put a lead-capture chatbot on
their own website, backed by a curated public knowledge base — not the
internal meeting transcripts.

## Authentication & organizations

- Sign-in is Google/GitHub OAuth only (Auth.js v5), no passwords.
- Auth.js manages its own identity records (`authUsers`, `authAccounts`,
  `authSessions` collections) for OAuth account linking. This is kept
  separate from our domain `User` model (`users` collection), which holds
  `organizationId` and `isManager`. The two are joined by email: on every
  sign-in, the `jwt` callback in `src/auth.ts` looks up (or creates) the
  matching domain `User` record and caches `organizationId`/`isManager` in
  the session's JWT.
- **Org name timing note**: `docs/PRE_BUILD_PLAN.md` originally described
  the manager providing an organization name *before* the OAuth redirect.
  This was implemented instead as a post-sign-in onboarding step (see
  `src/app/onboarding/`) — sign in first, then immediately create the org
  before reaching the dashboard. Same effective gate, without needing to
  thread state through the OAuth redirect. See `docs/NOTES.md` for the full
  rationale.
- `src/proxy.ts` (Next.js 16's replacement for `middleware.ts`, runs on the
  Node.js runtime) redirects: signed-out visitors away from
  `/dashboard`/`/onboarding` to `/signin`; signed-in users with no
  organization yet from `/dashboard` to `/onboarding`; and users who already
  have an organization away from `/onboarding` to `/dashboard`. Every
  protected server component/action re-checks `auth()` itself too, since
  Proxy coverage alone isn't guaranteed for every code path (e.g. Server
  Functions on excluded routes).

## Invitations

- A manager sends an invite (`src/app/dashboard/invitations/`) with just an
  email address. This creates an `Invitation` document (token, 7-day
  expiry) and emails a `/invite/[token]` link via Brevo.
- Opening that link shows the organization name and sign-in buttons. After
  OAuth completes, `/onboarding` looks up the most recent pending,
  non-expired `Invitation` matching the signed-in user's verified email —
  if one exists, the user joins that organization as a regular member
  instead of creating a new one. This lookup happens by email regardless of
  whether the user arrived via the invite link or a generic sign-in, so the
  authorization boundary is "your OAuth-verified email was invited," not
  "you clicked this exact link."

## Dashboard shell

- `/dashboard` — report list (empty until Phase 4/5 build ingestion and
  report generation).
- `/dashboard/profile` — read-only profile (name, email, organization,
  role).
- `/dashboard/invitations` — list of sent invitations; the send form is
  only shown to managers, and the server action re-checks `isManager`
  itself.

## Google Drive ingestion (Phase 4)

- A manager connects Google Drive from `/dashboard/settings`. This is a
  **separate** OAuth consent from sign-in (`/api/integrations/google-drive/connect`
  → `/callback`), requesting `drive.readonly` + offline access, so regular
  members never see a broader consent prompt than they need. The refresh
  token is encrypted (AES-256-GCM, `src/lib/crypto/tokenCipher.ts`) before
  being stored on the `Organization` document.
- On connect, the app looks for a Drive folder named "Meet Recordings"
  (Google Meet's default transcript destination) and registers a
  `changes.watch` webhook channel (`src/lib/drive/client.ts`) pointed at
  `/api/drive/webhook`. A manager can override the folder ID on the
  settings page if auto-detection doesn't find it.
- Drive doesn't tell you *what* changed in the webhook ping — it's just a
  "go check" signal. `src/app/api/drive/webhook/route.ts` verifies the
  ping's channel ID + token against the organization that registered it,
  then calls `changes.list()` with the organization's stored page token to
  get the actual changed files. A file is ingested as a `Transcript` only
  if it's a Google Doc, its name contains "Transcript", it's inside the
  watched folder, and its Drive file ID hasn't been ingested before
  (deduped via a unique index on `Transcript.driveFileId`).
- Watch channels expire after 7 days (Drive's maximum). `src/lib/drive/renew.ts`
  renews any channel expiring within 24 hours — called opportunistically
  when the settings page loads, and by a daily Vercel Cron job
  (`/api/cron/renew-drive-watch`, see `vercel.json`) as the real safety net.
- **Known limitation**: report generation runs synchronously inside the
  webhook handler (no job queue yet). On Vercel's default Hobby timeout
  this could exceed the limit for a long transcript across two LLM calls.
  Acceptable for MVP; revisit with a queue (e.g. Vercel Queues/Inngest) if
  it becomes a real problem.

## Report generation (Phases 5–6)

- Immediately after a transcript is ingested, `src/lib/ai/generateReport.ts`
  runs two schema-validated LLM calls (via the Vercel AI SDK's
  `generateObject` + Zod, not free-text parsing), each with an OpenAI →
  Gemini → Groq fallback chain (`src/lib/ai/providers.ts` — tries each
  provider in order, only moving to the next on failure):
  1. Summarize the transcript and extract tasks → this becomes the
     `Report`'s `summary`/`tasks`.
  2. Compare against the organization's previous `Report` (fetched with a
     plain Mongoose query, not an LLM tool) to decide which previously
     pending tasks are still unfinished → `pendingTasksFromPrevious`.
- Reports are listed on `/dashboard` (paginated, 5 per page per the Backend
  Rules) and viewable individually at `/dashboard/reports/[id]`, scoped to
  the caller's `organizationId` so one org can't view another's report by
  guessing an ID.
- Slack/email delivery of the finished report is Phase 8 — not built yet.

## Not yet implemented

Slack/email report delivery, the internal RAG-based dashboard AI
assistant, and the public website widget + lead capture are planned in
`docs/PRE_BUILD_PLAN.md` (Phases 7–11) but not built.
