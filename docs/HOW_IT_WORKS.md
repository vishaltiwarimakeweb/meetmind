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

## Not yet implemented

Google Docs/Meet ingestion, LLM report generation, the pending-task
comparison flow, Slack/email report delivery, the internal RAG-based
dashboard AI assistant, and the public website widget + lead capture are
all planned in `docs/PRE_BUILD_PLAN.md` (Phases 3–11) but not built.
