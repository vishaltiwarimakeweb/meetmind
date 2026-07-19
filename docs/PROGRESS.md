# Progress

## Done — Phases 0–2 (branch `feature/foundation-auth-invitations`, unpushed — see note below)

- Foundation, Auth.js v5 + org onboarding, member invitations, dashboard shell. See prior entry history / git log for detail; unchanged this session except where noted below.

## Done — Phases 4–6 (branch `feature/drive-ingestion-report-generation`, stacked on top of the branch above)

- **Google Drive ingestion (Phase 4)**: manager-initiated Drive connection
  (`/dashboard/settings`, separate OAuth consent from sign-in), encrypted
  refresh token storage, `changes.watch` webhook (`/api/drive/webhook`),
  folder + filename-based transcript matching, dedupe via
  `Transcript.driveFileId`, and daily Cron-based channel renewal
  (`/api/cron/renew-drive-watch` + `vercel.json`). Design decisions
  (manager-connects, watched-folder+filename matching, encrypted token
  storage) were confirmed with the user before building — see
  `docs/NOTES.md`.
- **Report generation (Phase 5)**: `src/lib/ai/generateReport.ts` calls
  the LLM (OpenAI → Gemini → Groq fallback, `src/lib/ai/providers.ts`)
  with `generateObject` + Zod schemas to summarize the transcript and
  extract tasks.
- **Pending-task comparison (Phase 6)**: a second LLM call compares
  against the organization's previous report (fetched with a plain query,
  not a tool call) to populate `pendingTasksFromPrevious`. This runs
  automatically right after ingestion — Phases 5 and 6 are one pipeline in
  the code, triggered together per transcript.
- **Dashboard**: report list is now paginated (5/page, per Backend Rules)
  and links to a new individual report page
  (`/dashboard/reports/[id]`, scoped to the caller's `organizationId`).
- `.env.example` updated with `DRIVE_TOKEN_ENCRYPTION_KEY`, `CRON_SECRET`,
  `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`. **These are new this
  session — the `.env.local` provided at the start of this session was
  populated before these existed, so it almost certainly does not have
  them yet.**

## ⚠️ Branch note — previous branch still hasn't been pushed

`feature/foundation-auth-invitations` (Phases 0–2) was never pushed —
this sandbox has no GitHub credentials (`git push` fails with "could not
read Username", `gh` isn't installed) and that hasn't changed this
session. This session's work is on
`feature/drive-ingestion-report-generation`, branched from the tip of the
unpushed branch (not from `main`), so it contains Phases 0–2 *and* 4–6
together. **You'll need to push both, in order**, e.g.:

```bash
git push -u origin feature/foundation-auth-invitations
git push -u origin feature/drive-ingestion-report-generation
```

Open the PR for `feature/foundation-auth-invitations` against `main`
first; open `feature/drive-ingestion-report-generation`'s PR against
`feature/foundation-auth-invitations` (or wait until the first merges,
then retarget it at `main`) — otherwise its diff will include the Phase
0–2 changes too.

## Verified this session

- `npx tsc --noEmit` and `npm run lint` — clean, no errors/warnings.
- `npm run build` — succeeds.
- **Real MongoDB connectivity confirmed**: with the `.env.local` you
  provided, `/invite/doesnotexist` correctly queried MongoDB and rendered
  the "invalid or expired" state (previously this failed with
  `ECONNREFUSED` against a fake local Mongo). `/api/auth/providers` also
  confirmed Auth.js booted correctly with real Google/GitHub client
  credentials and the MongoDB adapter.
- Route/authorization smoke tests via curl: unauthenticated `/dashboard`
  redirects to `/signin` (307); `/api/integrations/google-drive/connect`
  correctly 403s when not a manager; `/api/cron/renew-drive-watch`
  correctly 401s without the cron secret; `/api/drive/webhook` safely
  no-ops (200) on a request with no channel header.

## Not verified — needs a browser + the new env vars

This sandbox has no browser automation tool, so the following need manual
verification once you add the new env vars above:

- The actual Google sign-in round trip end to end (this was also true
  last session, still unverified).
- Connecting Google Drive from `/dashboard/settings` (needs a real Google
  account with Meet transcripts and the new `DRIVE_TOKEN_ENCRYPTION_KEY`).
- A real webhook delivery from Google → a new `Transcript` → a generated
  `Report` appearing on `/dashboard`. Since Drive's webhook needs a
  publicly reachable HTTPS URL, this can only be tested on a real
  deployment (or via a tunnel like ngrok for local dev), not in this
  sandbox.
- Whether `gpt-5` / `gemini-2.5-flash` / `moonshotai/kimi-k2-instruct-0905`
  (the exact model IDs used, confirmed against live provider docs this
  session, not memory) are the models you actually want — swap in
  `src/lib/ai/providers.ts` if not.

## Next up — Phase 7 (Dashboard AI assistant)

- RAG-only chat widget on authenticated pages, embeddings over
  `Transcript`/`Report` into the `Embedding` collection, org-scoped
  Atlas Vector Search. Needs a decision on the embedding model/provider
  before starting (can reuse OpenAI/Gemini, or a dedicated embeddings
  model) and confirmation that MongoDB Atlas Vector Search is available
  on your cluster tier.
