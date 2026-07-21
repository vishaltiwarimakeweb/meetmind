# MeetMind

MeetMind is an AI-powered, multi-tenant B2B SaaS app that turns Google Meet
transcripts into structured meeting reports. It summarizes each meeting,
extracts tasks, tracks which tasks from previous meetings are still pending,
and sends the final report to Slack and email. An AI assistant lets team
members ask questions about past meetings using their organization's own
transcripts (RAG).

## Current features (Phases 0–11 — full roadmap complete)

- **Authentication** — Google/GitHub OAuth via Auth.js v5. No passwords.
- **Organization onboarding** — the first person to sign in creates an
  organization and becomes its manager.
- **Member invitations** — managers invite teammates by email (sent via
  Brevo); accepting the link joins them to the organization.
- **Dashboard shell** — authenticated layout with navigation, a paginated
  report list, individual report pages, and a read-only profile page.
- **Google Drive ingestion** — a manager connects Google Drive; new Meet
  transcripts are detected via a Drive webhook and downloaded automatically.
- **AI report generation** — each new transcript is summarized into tasks
  and compared against the previous report to track what's still pending,
  with an OpenAI → Gemini → Groq fallback chain.
- **Dashboard AI assistant** — a RAG-only chat widget on every dashboard
  page, grounded in the organization's own transcripts/reports.
- **Messaging integration** — finished reports are emailed to every member
  and posted to Slack via an Incoming Webhook the manager configures.
- **Public website widget (knowledge base + lead capture)** — an
  embeddable script (`public/widget.js`) organizations can drop on their
  own website; it answers only from manager-curated `KnowledgeBaseDoc`
  content, never internal meeting data, and shows a non-blocking lead
  capture form alongside the chat.
- **Profile editing** — users can update their display name at
  `/dashboard/profile/edit`.

See `docs/PRE_BUILD_PLAN.md` for the full roadmap (all phases now built)
and `docs/PROGRESS.md` for current status and open follow-ups.

## Tech stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Auth.js v5 (`next-auth@beta`) with `@auth/mongodb-adapter`
- MongoDB + Mongoose
- Google Drive API (`googleapis`) for transcript ingestion
- Vercel AI SDK (`ai`, `@ai-sdk/openai`, `@ai-sdk/google`, `@ai-sdk/groq`) for
  report generation, embeddings, and the RAG assistants
- MongoDB Atlas Vector Search for semantic search over embeddings (needs a
  one-time index setup — see `docs/HOW_IT_WORKS.md`)
- Brevo for transactional email
- Vercel for deployment (including a daily Cron job for Drive watch renewal)

## Running locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in real values (MongoDB URI,
   Google/GitHub OAuth app credentials, a random `AUTH_SECRET`, and a Brevo
   API key). `.env.local` is gitignored and never committed.

3. Start the dev server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

## Learn more about Next.js

- [Next.js Documentation](https://nextjs.org/docs)
- [Learn Next.js](https://nextjs.org/learn)
