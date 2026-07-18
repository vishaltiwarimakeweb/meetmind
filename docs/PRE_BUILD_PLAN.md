# Project Overview

- This is an AI powered Multi-tenancy B2B CRUD SaaS Full Stack application with features like authentication, Multi AI agents, Google Meet integration, Google Docs Integration, Messaging apps ( Email & Slack ) integration, LLM exposing certain tools after determining user's intent and the Backend making the call and the LLM sends the backend response to the user after summarizing it in the natural language. Firstly, organization's manager signs up via Google/Github OAuth and register an organization in the database. They can then invite other members to join the organization afterwards via email which contains a link to join their organization via Google/Github OAuth. Upon clicking the members automatically sign in to the application. The app is integrated to Google Meet such that whenever a meeting is over on Meet, a transcript of the meet is generated and saved to Google Docs, the backend which is integrated to the Google Docs detects a new transcript and downloads it and stores it for that date. Now comes the heart of this entire application, this transcript is now sent to the LLM, the LLM then summarizes the transcript, extracts proposed tasks in the tasks, compare with the previous meetings and points out the tasks which are still not completed and those which were not completed but are completed now. After a final report summarizing all this is generated, the report is firstly saved to the database for that date & then sent to groups on Slack & Email automatically.
- There are **two separate AI-facing surfaces**, not one:
  - **Dashboard AI assistant** — available only to signed-in org members, answers from that organization's meeting transcripts/reports via RAG.
  - **Public widget** — embeddable on the organization's own public website for anonymous visitors, answers from a separate org-curated public knowledge base (never from internal meeting transcripts), and surfaces a lead capture form.

# Tech Stack

## Frontend

────────────

- Next.js App Router
- TypeScript
- TailwindC SS
- Lucide React
- React Toastify

## Backend

────────────

- Next.js Route Handlers
- Server Components
- Server Actions (where appropriate)
- Brevo ( for Email sending )

## Database

────────────

- MongoDB
- Mongoose

## Authentication

────────────

- Google/Github OAuth via NextAuth (Auth.js) with a MongoDB adapter.
  NextAuth manages its own `Account`/`Session` collections — no OAuth
  provider fields are stored on the `User` model directly.

## AI

────────────

- OpenAI + Gemini + Groq (Fallback)
- RAG
- No LLM tool-calling / MCP tools in the initial build — the assistant
  and report-generation flows only answer/summarize from context that is
  fetched by plain server-side code and passed into the prompt.

## Embeddings

────────────

- MongoDB Atlas Vector Search
  (or another vector DB later)
- Every vector query is scoped by `organizationId`, and for the widget
  additionally scoped to `sourceType: knowledgeBaseDoc`, so one tenant's
  data (or internal transcripts) can never surface in another
  tenant's/the public widget's results.

## Storage

────────────

- Google Drive

## Messaging

────────────

- Slack
- Email

## Deployment

────────────

- Vercel

---

# Features

## Authentication

- No credentials, direct sign-in via Google/Github OAuth & OpenID.
- If directly registering, the user will be considered as the organization's manager and has to provide organization's name before signing va OAuth.
- The organization's manager can then invite other members to join via email which contains invitation link.
- Upon clicking, the user is redirected to a page to join via Google/Github OAuth and upon selecting a provider, the user signs in to the app and joins the orgainzation.
- The user can now view the transcript's report for each date, chat with the AI assistant and ask queries exactly the same as manager.
- Only the manager the manager can send invitations and update/delete the transcript report.

## Google Docs Integration

- After Google Meet's meeting is over, a transcript for that meeting is saved to the Google Docs.
- This transcript is automatically downloaded by the backend and saved to the database for that date.

## LLM Report generation

- A fallback LLM approach is used here : OpenAI -> Gemini -> Groq to avoid failures.
- The first LLM call is made and the LLM is supplied the transcript to summarize it, extract tasks discussed in it and generates an initial report with bullet points.
- The formatted date of creation of those tasks is explicitly mentioned in the initial report.
- Before the second LLM call, the backend fetches the last inserted document in the reports collection itself (plain server code — `await Report.findOne({ organizationId }).sort({ createdAt: -1 })`), **not** as an LLM-invoked tool. The fetched report is passed into the next prompt as context.
- The second LLM call finds the pending tasks from that last report and generates the pending tasks list, if there's no last report or no unfinished task, it says No unfinished tasks.
- If there are 1 or more pending tasks for the mentioned dates, the pending tasks list mentions those as unfinished since the date mentioned in the last report.
- A final LLM call merges the initial report and the pending tasks list: if a previously pending task is not discussed or not discussed as completed in the new transcript, it stays pending in the final report since the date mentioned in the pending tasks list.
- This final report is now stored in the database as the transcript report for that date and also sent to the integrated messaging apps( Email & Slack ).

## Dashboard AI Assistant

- There's a chat widget on all authenticated dashboard pages at the bottom-right which opens up a chat screen upon clicking.
- It is a RAG-only LLM (no tool-calling) that answers using that organization's meeting transcripts/reports as its knowledge base.

## Public Website Widget & Lead Capture

- A separate, embeddable chat widget an organization can place on **its own public website** for anonymous visitors.
- It is a RAG-only LLM that answers from a `KnowledgeBaseDoc` set the organization curates for public consumption — it never has access to internal meeting transcripts/reports.
- A lead capture form is shown alongside the widget wherever it's embedded, capturing name/email from visitors and storing them as `Lead` records visible on the dashboard.
- The widget authenticates to the backend via a per-organization public embed key (not a user session), since visitors are anonymous.

---

# Database Schema

All collections use Mongoose `{ timestamps: true }` (adds `createdAt`/`updatedAt`) — timestamps are written out below only where a schema needs them for reasons beyond the default.

## Organization

```
{
    _id : ObjectId alloted by MongoDB by default
    name : String, required, minlength : 5
    widgetKey : String, required, unique
                -- public embed key used to authenticate the anonymous
                   website widget to the backend (no user session exists)
    createdAt / updatedAt : timestamps
}
```

## User

```
{
    _id : ObjectId alloted by MongoDB by default
    name : String  --\, required, minlength : 2
                      --------> Provided by OAuth provider
    email : String,--/, unique, lowercase
    organizationId : mongoose.Schema.Types.ObjectId, ref to organization
    isManager : Boolean, default : false
    createdAt / updatedAt : timestamps
}
```

OAuth account/session data (provider, tokens) lives in NextAuth's own
`Account`/`Session` collections via the MongoDB adapter — not duplicated here.

## Invitation

```
{
    _id : ObjectId alloted by MongoDB by default
    organizationId : mongoose.Schema.Types.ObjectId, ref to organization
    email : String, required, lowercase
    token : String, required, unique
    status : String, enum : [pending, accepted, expired], default : pending
    invitedBy : mongoose.Schema.Types.ObjectId, ref to user
    expiresAt : Date, required
    createdAt / updatedAt : timestamps
}
```

## Transcripts

```
{
    _id : ObjectId alloted by MongoDB by default
    organizationId : mongoose.Schema.Types.ObjectId, ref to organization
    transcript : String, required
    meetingDate : Date, required
                  -- when the Meet call happened, distinct from createdAt
                     (when the backend ingested the doc)
    createdAt / updatedAt : timestamps
}
```

## Report

```
{
    _id : ObjectId alloted by MongoDB by default
    transcriptId : mongoose.Schema.Types.ObjectId, ref to transcript
    organizationId : mongoose.Schema.Types.ObjectId, ref to organization
                      -- denormalized for org-scoped queries/pagination
    summary : String, required
    tasks : [{ description : String, status : String, enum : [pending, completed] }]
    pendingTasksFromPrevious : [{ description : String, sinceDate : Date }]
    createdAt / updatedAt : timestamps
}
```

## Message

```
{
    _id : ObjectId alloted by MongoDB by default
    organizationId : mongoose.Schema.Types.ObjectId, ref to organization
    forUser : mongoose.Schema.Types.ObjectId, ref to user, required : false
              -- null for anonymous public-widget conversations
    sessionId : String, required
                -- groups messages into one conversation; the only
                   identity anonymous widget visitors have
    content : String, required
    sentBy : String, enum : [user, assistant]
    createdAt / updatedAt : timestamps
}
```

## KnowledgeBaseDoc

```
{
    _id : ObjectId alloted by MongoDB by default
    organizationId : mongoose.Schema.Types.ObjectId, ref to organization
    title : String, required
    content : String, required
    createdAt / updatedAt : timestamps
}
```

## Lead

```
{
    _id : ObjectId alloted by MongoDB by default
    organizationId : mongoose.Schema.Types.ObjectId, ref to organization
    name : String, required
    email : String, required, lowercase
    sourceSessionId : String
                       -- ties the lead back to its widget conversation
    createdAt / updatedAt : timestamps
}
```

## Embedding

```
{
    _id : ObjectId alloted by MongoDB by default
    organizationId : mongoose.Schema.Types.ObjectId, ref to organization
    sourceType : String, enum : [transcript, report, knowledgeBaseDoc]
    sourceId : mongoose.Schema.Types.ObjectId
    chunkText : String, required
    vector : [Number]
              -- indexed via MongoDB Atlas Vector Search
    createdAt / updatedAt : timestamps
}
```

# Frontend Pages

- Landing Page advertising the app's features.
- Dashboard to view transcript
- Profile page
- Edit Profile
- Sign In
- View Invitations page
- Individual transcript report page
- Navbar ( visible only after signing in ) contains the link to all the pages : Dashboard, profile, invitations

The public widget and its lead capture form are **not** dashboard pages —
they are a small embeddable script served for organizations to place on
their own external website, authenticated via the organization's
`widgetKey` rather than a user session.

# UI Rules

- Dark/Light mode UI using Tailwind CSS
- Modern and eye-catching UI of all the pages using decent colors.
- Attractive layout of all the pages
- Loaders on pages and buttons ( on action )
- Toasters on backend responses
- Optismistic UI updates

# Backend Rules

- Pagination with a limit of 5 transcript reports.
- Every query (including vector search) is scoped by `organizationId`;
  the public widget's vector search is additionally scoped to
  `sourceType: knowledgeBaseDoc` so internal transcripts/reports are
  never reachable from the public surface.

# Implementation Criteria

Each phase below is small and independently testable/deployable before
the next one starts.

## Phase 0 — Foundation

- Next.js + Tailwind scaffold, Mongoose connection, base schemas above (no auth logic yet).
- Deployable check: app boots, DB connects.

## Phase 1 — Auth + Org bootstrap

- Google/Github OAuth via NextAuth, manager sign-up creates an `Organization` (with `widgetKey` generated).
- Deployable check: sign in, see an empty dashboard.

## Phase 2 — Member invitations

- `Invitation` model, invite email via Brevo, accept-and-join flow.
- Deployable check: manager invites a member, invitee joins the org via the link.

## Phase 3 — Dashboard shell

- Navbar, paginated report list (empty state), read-only profile page.
- Deployable check: authenticated pages render real (if empty) data.

## Phase 4 — Google Docs/Meet ingestion

- Detect new transcript doc, download it, store as `Transcript`.
- Deployable check: a new Meet transcript results in a new `Transcript` row.

## Phase 5 — Report generation (RAG-only, no tool-calling)

- Single LLM call: transcript in, `Report` (summary + tasks) out, with OpenAI → Gemini → Groq fallback.
- Deployable check: transcript produces a visible report on the report page.

## Phase 6 — Pending-task comparison

- Second LLM call using the previously fetched last report (plain server-side fetch, not an LLM tool) to merge pending tasks into the new report.
- Deployable check: an unfinished task from a prior report appears as pending in the next one.

## Phase 7 — Dashboard AI assistant (internal, RAG)

- Chat widget on authenticated pages, embeddings over `Transcript`/`Report`, org-scoped vector search, RAG-only answers (no tools).
- Deployable check: a signed-in user asks a question and gets an answer grounded in their org's transcripts.

## Phase 8 — Messaging integration

- Send the finalized report to Slack + Email.
- Deployable check: a new report triggers a Slack message and an email.

## Phase 9 — Public widget: knowledge base

- `KnowledgeBaseDoc` CRUD for managers, embeddings pipeline, embeddable script, RAG-only Q&A scoped to that org's public docs via `widgetKey`.
- Deployable check: the embedded widget on a test page answers from the org's public docs only.

## Phase 10 — Public widget: lead capture

- Lead form rendered alongside the embedded widget, `Lead` persistence, visible in the dashboard.
- Deployable check: submitting the form on the embedded page creates a `Lead` visible to the org's manager.

## Phase 11 — Profile editing

- Update profile with backend validation.
- Deployable check: profile edits persist and reflect immediately in the UI.
