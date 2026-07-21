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

## Embeddings & RAG (shared infrastructure for Phases 7 & 9)

- `src/lib/ai/embeddings.ts` chunks text (~1500 chars, 200 overlap) and
  embeds each chunk via a fallback chain — OpenAI `text-embedding-3-small`
  first, falling through to Gemini `gemini-embedding-001` on failure
  (Groq has no embedding models, so unlike the text-generation fallback in
  `providers.ts` this one only has two providers). Gemini is forced to
  `outputDimensionality: 1536` via `providerOptions` so both providers
  produce vectors compatible with the one shared Atlas index — a
  `assertDimensions` check fails loudly rather than silently storing a
  wrong-sized vector if that ever drifts. Results are stored in the
  `Embedding` collection with `organizationId` + `sourceType`
  (`transcript` | `report` | `knowledgeBaseDoc`).
  Verified live: with the real `OPENAI_API_KEY` quota-exhausted, both the
  embedding step and the answer-generation step correctly fell through to
  Gemini and returned a real, grounded reply — see `docs/NOTES.md`.
- Retrieval runs an Atlas Vector Search `$vectorSearch` aggregation,
  **always** pre-filtered by `organizationId`, and by `sourceType` when the
  caller needs isolation (the public widget only ever searches
  `knowledgeBaseDoc` — see Phase 9 below).
- **Requires a one-time manual setup step this code cannot do for you**:
  create an Atlas Vector Search index named `embedding_vector_index` on the
  `embeddings` collection:
  ```json
  {
    "fields": [
      { "type": "vector", "path": "vector", "numDimensions": 1536, "similarity": "cosine" },
      { "type": "filter", "path": "organizationId" },
      { "type": "filter", "path": "sourceType" }
    ]
  }
  ```
  Confirmed working on the free M0 tier (one vector index limit, which is
  all this app needs). Until this index exists, `searchSimilarChunks`
  will error, which is caught (non-fatal) everywhere it's called except the
  chat endpoints themselves, where it'll surface as a failed reply.

## Dashboard AI assistant (Phase 7)

- A floating chat bubble (`src/components/ChatWidget.tsx`) on every
  `/dashboard/*` page, backed by `src/app/dashboard/assistant/actions.ts`.
- RAG-only, no tool-calling: embeds the question, vector-searches
  `transcript`/`report` chunks scoped to the caller's `organizationId`,
  and answers from that context via `generateTextWithFallback`
  (OpenAI → Gemini → Groq, same chain as report generation).
  If nothing relevant is found, the model is told to say so rather than
  guess.
- Conversation history is stored in `Message` (`sessionId: "dashboard:<userId>"`,
  `forUser` set) and reloaded when the widget opens.

## Messaging integration (Phase 8)

- Fires automatically at the end of `generateReportForTranscript`
  (`src/lib/messaging/notifyReport.ts`) — never throws, since a delivery
  failure shouldn't undo a report that already exists in the database.
- **Email**: every member of the organization gets an individual email via
  Brevo (`sendReportEmail` in `src/lib/email/brevo.ts`) — looped per
  recipient rather than one email with everyone in `to`/`bcc`, simplest
  option for MVP-sized orgs.
- **Slack**: a manager pastes a Slack **Incoming Webhook URL** (from
  `/dashboard/settings`) into the `Organization.slackWebhookUrl` field;
  `src/lib/messaging/slack.ts` POSTs a simple text message to it. Chosen
  over a full Slack OAuth app specifically to avoid Slack's app-review/
  installation flow for an MVP — no bot token, no channel picker, just a
  webhook URL from the org's own Slack settings.

## Public website widget — knowledge base (Phase 9)

- Managers curate `KnowledgeBaseDoc` entries at `/dashboard/knowledge-base`
  (title + content); each is chunked/embedded the same way as transcripts
  and reports, but tagged `sourceType: "knowledgeBaseDoc"`.
- The embed snippet shown on that page (`<script src=".../widget.js"
  data-widget-key="...">`) points at a plain static file,
  `public/widget.js` — vanilla JS, no framework/build step, so it can be
  dropped into any external site regardless of what that site is built
  with. It renders a floating chat bubble and posts to
  `/api/widget/chat`.
- `/api/widget/chat` (`src/app/api/widget/chat/route.ts`) is public (no
  session) and CORS-open (`Access-Control-Allow-Origin: *`), since it's
  called from arbitrary third-party origins. Authorization instead comes
  from the organization's `widgetKey` in the request body — **never** the
  caller's origin, which can't be trusted.
- **Isolation boundary**: this endpoint's vector search is hardcoded to
  `sourceTypes: ["knowledgeBaseDoc"]`. It has no code path to reach
  `transcript`/`report` embeddings, so a public website visitor can never
  see anything from internal meetings — this was the core security
  requirement flagged during the original architecture review.
- Visitor conversations are stored in `Message` with `forUser: null` and a
  `sessionId` generated client-side (persisted in the visitor's
  `localStorage`), since widget visitors have no account.

## Public widget — lead capture (Phase 10)

- A compact "Leave your email" section renders inside the widget panel,
  between the header and the chat messages — **alongside** the chat, not
  gating it; visitors can ignore it entirely and just chat.
- Submitting posts to `/api/widget/lead` (same public/CORS/widgetKey-auth
  pattern as `/api/widget/chat`), creating a `Lead` document. The widget
  remembers submission in the visitor's `localStorage`
  (`meetmind_widget_lead_submitted`) so it doesn't ask again.
- Managers see captured leads at `/dashboard/leads`.

## Profile editing (Phase 11)

- `/dashboard/profile/edit` lets a user change their display name
  (`minlength: 2`, matching the `User` schema); email stays read-only
  since it's tied to the OAuth identity.
- The session JWT caches `name` (set at sign-in from the OAuth profile),
  so `src/auth.ts`'s `jwt` callback now also refreshes it from the DB
  `User` record whenever a refresh is triggered — the same
  `unstable_update({})` pattern already used by onboarding — otherwise the
  Navbar would keep showing the old name until the next full sign-in.

## Roadmap status

All 12 phases in `docs/PRE_BUILD_PLAN.md` (0–11) are now implemented.
Remaining work is polish/hardening rather than new phases — see
`docs/PROGRESS.md` for what's unverified and any follow-ups worth
revisiting (e.g. the synchronous report-generation-inside-webhook
limitation noted in Phase 4).
