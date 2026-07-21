<!-- To keep track of what mistakes did the AI coding assistant made throughout the project and what prompts I provided everytime -->

# First Prompt :

- Read CLAUDE.md and PRE_BUILD_PLAN.md before doing anything else. We are building this application incrementally. Do not generate the entire application.1. Read and understand the project requirements.2. Review the architecture described in PRE_BUILD_PLAN.md. 3. Point out any inconsistencies, missing requirements, or architectural concerns. 4. Suggest improvements, but do not implement anything yet. 5. Once the architecture is finalized, propose a development roadmap divided into small phases, where each phase is independently testable and deployable. Do not write code in this step. Yes, don't build everything at once, start with a MVP foundation, don't create MCP tools in the first build, only make the AI answer from the knowledge base, create a recommended schema with timestamps, treat widget and the dashboard as separate surfaces, the lead capture form must appear wherethe widget is visible i.e, at the organization's webpage. Proceed with recommended & suggested setup.

# Base Prompt :

- Before making any changes:

0. Check PROGRESS.md.
1. Read CLAUDE.md.
2. Read docs/PRE_BUILD_PLAN.md.
3. Follow those documents throughout this session unless I explicitly tell you otherwise.

Acknowledge once you've finished reading them, check PROGRESS.md and continue building. Implement 3 phases at a time.

# 2026-07-18 — Phases 0–2 implementation notes

- **Deliberate deviation from PRE_BUILD_PLAN.md**: the plan says the manager
  provides the organization name "before signing via OAuth." Implemented as
  a post-sign-in `/onboarding` step instead — threading the org name
  through an OAuth redirect requires fragile cookie/state workarounds for
  no real UX benefit, since the user still can't reach the dashboard
  without naming their org first either way. Flagged during the
  architecture review step; user did not object.
- **Version-specific findings that changed the plan mid-build** (found via
  live docs lookups, not memory, since this is a very recent Next.js/React
  stack):
  - Next.js 16 replaced `middleware.ts` with `proxy.ts`, and Proxy now runs
    on the **Node.js runtime by default** (previously Edge-only). This
    meant the usual Auth.js "edge-safe config split" (a DB-free
    `auth.config.ts` for middleware) was unnecessary — `src/proxy.ts`
    safely imports the full `auth()` from `src/auth.ts`, Mongoose calls and
    all.
  - `next-auth@5` (Auth.js v5, required for React 19/Next 16 — v4 is not a
    good fit) is used instead of the `next-auth@4` API implied by
    "NextAuth" in `PRE_BUILD_PLAN.md`'s auth section.
  - `npm install mongodb` with no version pin pulled v7, but
    `@auth/mongodb-adapter@3.11.2` peer-depends on `mongodb@^6` — pinned to
    `^6` explicitly to avoid a real incompatibility, not just a benign
    ERESOLVE warning.
  - Auth.js's MongoDB adapter defaults to a `users` collection, which
    collides with our own Mongoose `User` model (which also defaults to
    `users`). Fixed by renaming the adapter's collections to
    `authUsers`/`authAccounts`/`authSessions`/`authVerificationTokens` in
    `src/auth.ts`, keeping our domain `User` model as the sole owner of
    `users`.
- **Testing limitation**: this sandbox has no MongoDB instance and no real
  OAuth app credentials, so DB-backed flows and the actual OAuth round trip
  could not be exercised in a browser this session — only typecheck, lint,
  build, and curl-based smoke tests of the routes that don't need live
  data/auth. See `docs/PROGRESS.md` for exactly what's unverified.

# 2026-07-21 — real secrets pasted into .env.example

- Mid-session, real API keys/secrets (OpenAI, Gemini, Groq, the Drive
  token encryption key, the cron secret) ended up pasted directly into
  `.env.example` instead of `.env.local`. `.env.example` is a git-tracked
  file meant to hold dummy placeholders only — this was caught before any
  commit happened and reverted to placeholders. Per the project's security
  rules, `.env.local` is never touched by the assistant in either
  direction, so real values always have to be moved there by the user
  manually. **Lesson**: always check `git diff`/`git status` on
  `.env.example` before committing, in case real values land there again.

# 2026-07-21 — Google OAuth redirect URI mismatches (two separate flows)

- This app uses one Google OAuth client for two independent flows: sign-in
  (`{AUTH_URL}/api/auth/callback/google`, via Auth.js) and the Drive
  connect flow (`{NEXT_PUBLIC_APP_URL}/api/integrations/google-drive/callback`,
  a separate raw OAuth2Client). Google Cloud Console needs **both** URIs
  registered as "Authorized redirect URIs" on the same client — fixing one
  doesn't fix the other, and the error message (`redirect_uri_mismatch`)
  doesn't say which one is missing. Both are now documented as a comment
  directly above `AUTH_GOOGLE_ID` in `.env.example`.
- Separately, Drive's `changes.watch` webhook registration flatly rejects
  non-HTTPS addresses (`WebHook callback must be HTTPS`) — `localhost`
  can never work as `NEXT_PUBLIC_APP_URL` for the Drive-connect flow, a
  tunnel (ngrok recommended over localtunnel — localtunnel's first-visit
  interstitial page would silently break Google's webhook POSTs) or a real
  deployment is required to test Drive ingestion locally.

# 2026-07-21 — Phases 7–9 design decisions

- **Slack via Incoming Webhook, not a full OAuth app**: `PRE_BUILD_PLAN.md`
  just said "Slack" without specifying the integration model. Chose a
  manager-pasted Incoming Webhook URL over a full Slack App (OAuth,
  bot token, channel picker) — avoids Slack's app review/install flow
  entirely, which is out of scope for an MVP. Not confirmed with the user
  before building (unlike the Phase 4 Drive decisions), since it's clearly
  the simpler/recommended option and the user had signaled a preference
  for the assistant to proceed with recommended defaults rather than pause
  repeatedly.
- **Embeddings provider**: OpenAI `text-embedding-3-small` only, no
  fallback chain for embeddings (unlike the report/chat LLM calls). Chosen
  for simplicity — embeddings are comparatively high-uptime, and adding a
  second provider here would mean managing two different vector
  dimensionalities against one Atlas index, real added complexity for
  little MVP benefit.
- **Atlas Vector Search tier**: MongoDB's own docs contradict each other on
  M0 (free tier) support — flagged in `docs/PROGRESS.md` rather than
  guessed at, since this genuinely blocks Phases 7 & 9 if wrong and can
  only be confirmed against the user's actual cluster.

# 2026-07-21 — Phases 10–11 (final two)

- **Atlas M0 tier confirmed working** by the user directly — the
  open question from the Phase 7–9 session is resolved; docs updated to
  state this as fact rather than an unconfirmed caveat.
- **Session name goes stale after profile edits — needed a jwt callback
  fix, not just a new page**: `session.user.name` is normally seeded once
  from the OAuth profile at sign-in and never touched again. Editing the
  name in our own `User` collection doesn't change that cached JWT value
  by itself. Fixed by having `src/auth.ts`'s `jwt` callback also refresh
  `token.name` from the DB whenever it refreshes org data, and calling
  `unstable_update({})` in `updateProfile` (same pattern already
  established for onboarding). Worth remembering for any other
  user-editable field that ends up cached in the session/JWT.

# 2026-07-21 — /verify caught a real gap: embeddings had no fallback

- Ran `/verify` against "the AI fallback approach." Driving the real,
  live public widget chat endpoint (real org, real widgetKey) surfaced a
  genuine production issue: the real `OPENAI_API_KEY` is quota-exhausted
  (429 `insufficient_quota`), and `searchSimilarChunks` (embeddings) calls
  **only** OpenAI — the earlier "no fallback chain for embeddings, chosen
  for simplicity" decision (see the Phases 7–9 entry above) turned out to
  be the actual failure point, not the LLM fallback chain. The widget
  chat route doesn't catch embeddings failures separately, so the whole
  request 500'd before `generateTextWithFallback` (which works fine, this
  was independently confirmed by isolating it behind a temporary route)
  ever ran.
- **Fixed**: `src/lib/ai/embeddings.ts` now has its own two-provider
  fallback chain (OpenAI → Gemini; Groq has no embedding models so it's
  not part of this one). The tricky part is dimension compatibility —
  different providers' embeddings aren't interchangeable, and this app
  has one shared Atlas index with a fixed `numDimensions: 1536`. Gemini's
  `gemini-embedding-001` defaults to 3072 dims, so it's forced to
  `outputDimensionality: 1536` via `providerOptions`, with a runtime
  `assertDimensions` check that throws rather than silently storing/
  querying a wrong-sized vector if that ever drifts (e.g. a model swap
  someone forgets to dimension-match).
  Note: there's a known Vercel AI SDK GitHub issue where
  `outputDimensionality` doesn't apply when routed through the AI
  Gateway's model-string convention — doesn't apply here since this app
  uses `createGoogleGenerativeAI` directly, but worth re-checking if this
  code ever migrates to the Gateway pattern.
- **Re-verified live after the fix**: same real request against the same
  quota-exhausted OpenAI key now returns 200 with a correctly-grounded
  reply. Log confirmed both fallback chains fired in sequence — embeddings
  fell OpenAI→Gemini, then text generation fell OpenAI→Gemini — exactly
  as designed, not a fluke (two independent runs both showed it).
- **Real cost of this**: with OpenAI down, every request now pays two
  separate ~10–15s internal retry-then-fallback sequences (embeddings +
  generation) — one request took 28.5s end to end. Not a bug, just worth
  knowing: this is what "the fallback works" costs in latency when the
  first provider in the chain is the one that's broken. Fixing the real
  OpenAI billing issue is still the actual fix for user-facing speed.

# 2026-07-19 — Phases 4–6 (Drive ingestion + report generation)

- **Asked before building, per the "ask on vague requirements" rule**:
  whose Drive gets watched, how transcript files get matched, and how the
  refresh token is stored — all three materially change the architecture
  and security posture. User picked all three recommended options: (1) a
  manager connects Drive separately (not a broader consent for every
  member at sign-in), (2) watched folder + filename pattern rather than
  scanning the whole Drive, (3) encrypt the refresh token at rest rather
  than storing it plaintext.
- **Simplified from 3 LLM calls to 2**: `PRE_BUILD_PLAN.md`'s prose
  description implied 3 sequential LLM calls (summarize, find pending,
  merge). The Phase 5/6 breakdown in the same doc's Implementation
  Criteria only describes 2 ("single LLM call" for Phase 5, one more
  "second LLM call ... to merge" for Phase 6) — built to the phase
  breakdown, not the earlier prose, and updated the prose section to match
  so the two don't contradict each other anymore.
- **`.env.local` timing gotcha**: the user said "all credentials have been
  placed in .env.local" for this session, but that was filled in against
  the _previous_ `.env.example` (Mongo/OAuth/Brevo only) — this session
  added five more required vars (`DRIVE_TOKEN_ENCRYPTION_KEY`,
  `CRON_SECRET`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`) that
  are almost certainly still missing. Don't assume "credentials are in
  place" carries forward to vars added in a later session.
- **Real Mongo connectivity confirmed this session** (see
  `docs/PROGRESS.md` for the exact evidence) — the previous session's
  `ECONNREFUSED` limitation is gone now that a real `.env.local` exists,
  though OAuth/Drive/LLM flows still need a real browser to verify, which
  this environment doesn't have.
- **Known accepted gap, not a bug**: report generation runs synchronously
  inside the Drive webhook HTTP handler (no job queue). Could exceed
  Vercel's default serverless timeout for a long transcript. Deliberately
  deferred rather than adding queue infrastructure speculatively — flagged
  in `docs/HOW_IT_WORKS.md` and `docs/PROGRESS.md` as a revisit-if-it-
  becomes-a-problem item, not solved now, per the KISS/YAGNI rule.
- **Branching**: `feature/foundation-auth-invitations` (Phases 0–2) still
  isn't pushed (no git credentials in this sandbox, unchanged from last
  session). This session's branch,
  `feature/drive-ingestion-report-generation`, was created from that
  branch's tip rather than from `main`, since branching from `main` would
  have silently dropped Phases 0–2. Both need pushing, in order — see
  `docs/PROGRESS.md`.

# Claude failed to implement the fallback AI approach
