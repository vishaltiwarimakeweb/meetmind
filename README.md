# MeetMind

MeetMind is an AI-powered, multi-tenant B2B SaaS app that turns Google Meet
transcripts into structured meeting reports. It summarizes each meeting,
extracts tasks, tracks which tasks from previous meetings are still pending,
and sends the final report to Slack and email. An AI assistant lets team
members ask questions about past meetings using their organization's own
transcripts (RAG).

## Current features (Phases 0–2)

- **Authentication** — Google/GitHub OAuth via Auth.js v5. No passwords.
- **Organization onboarding** — the first person to sign in creates an
  organization and becomes its manager.
- **Member invitations** — managers invite teammates by email (sent via
  Brevo); accepting the link joins them to the organization.
- **Dashboard shell** — authenticated layout with navigation, an empty
  report list, and a read-only profile page.

Meeting ingestion, AI report generation, messaging integration, the AI
assistant, and the public website widget are not built yet — see
`docs/PRE_BUILD_PLAN.md` for the full roadmap and `docs/PROGRESS.md` for
current status.

## Tech stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Auth.js v5 (`next-auth@beta`) with `@auth/mongodb-adapter`
- MongoDB + Mongoose
- Brevo for transactional email
- Vercel for deployment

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
