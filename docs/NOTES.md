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
  the *previous* `.env.example` (Mongo/OAuth/Brevo only) — this session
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
