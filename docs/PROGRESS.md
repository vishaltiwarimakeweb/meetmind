# Progress

## Done — Phases 0–2 (branch `feature/foundation-auth-invitations`)

- **Foundation**: Mongoose + native MongoClient connections
  (`src/lib/db/`), all 9 Mongoose models from `docs/PRE_BUILD_PLAN.md`
  (`src/models/`), `.env.example` updated with all required vars.
- **Auth + org bootstrap**: Auth.js v5 (`src/auth.ts`) with Google/GitHub
  OAuth and `@auth/mongodb-adapter` (using separate `auth*` collections to
  avoid colliding with our own `User` model's `users` collection). JWT
  session strategy, enriched with `organizationId`/`isManager` from our
  domain `User` record. `src/proxy.ts` handles route protection/redirects.
  `/onboarding` lets a new user create an organization (becoming its
  manager) — implemented as a post-sign-in step rather than pre-OAuth; see
  `docs/NOTES.md`.
- **Member invitations**: managers send invites from
  `/dashboard/invitations` (Brevo email with a 7-day-expiry token link);
  `/invite/[token]` shows the org name and sign-in buttons; onboarding
  auto-joins the inviting org if a pending invitation matches the signed-in
  user's email.
- **Dashboard shell**: protected layout with Navbar, empty report list,
  read-only profile page.
- Landing page rewritten to advertise the actual product instead of the
  create-next-app placeholder.

## Verified

- `npx tsc --noEmit` — clean.
- `npm run lint` — clean, no errors or warnings.
- `npm run build` — succeeds (with placeholder env vars; see below).
- Dev server smoke test via curl: `/` and `/signin` render expected
  content; unauthenticated `GET /dashboard` correctly 307-redirects to
  `/signin` (confirms `src/proxy.ts` route protection works).

## Not verified (needs real credentials — none available in this session)

This sandbox has no MongoDB instance and no real Google/GitHub OAuth app
credentials, so the following could **not** be exercised end-to-end and
should be manually tested once real values are in `.env.local`:

- Actual OAuth sign-in round trip (Google and GitHub).
- Org creation on `/onboarding` and the session-refresh-then-redirect flow
  (`unstable_update` + `src/app/onboarding/actions.ts`).
- Sending a real invitation email via Brevo and accepting it.
- Any page that queries MongoDB (profile page, invitations list, invite
  landing page with a real token) — these were confirmed to compile and
  route correctly, but not confirmed against live data.

Also worth double-checking once a real Brevo key exists: the
`sendInvitationEmail` HTML content is minimal (no branding/styling) —
acceptable for MVP but a candidate for polish later.

## Next up — Phase 3 (Google Docs/Meet ingestion)

- Detect a new Meet transcript doc in Google Drive (webhook or polling —
  needs a decision) and download it into a `Transcript` document.
- Requires Google Drive/Docs OAuth scopes beyond basic sign-in, and a
  decision on how ingestion is triggered (cron route, Drive push
  notification, etc.) before implementation starts.
