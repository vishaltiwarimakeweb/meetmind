# Progress

## 🎉 All 12 phases (0–11) from `docs/PRE_BUILD_PLAN.md` are implemented

This session (branch `feature/lead-capture-profile-editing`, stacked on
the two unpushed branches before it — see the branch note below) finished
the last two:

- **Phase 10 — Public widget: lead capture**. A compact "leave your email"
  section renders inside the widget panel, alongside the chat (not gating
  it — confirmed against `PRE_BUILD_PLAN.md`'s exact wording). Posts to
  the new public `/api/widget/lead` (same CORS/widgetKey-auth pattern as
  `/api/widget/chat`), creating a `Lead`. Visible to managers/members at
  `/dashboard/leads`.
- **Phase 11 — Profile editing**. `/dashboard/profile/edit` lets a user
  change their display name. Required extending `src/auth.ts`'s `jwt`
  callback to also refresh the cached session `name` from the DB (same
  `unstable_update({})` pattern as onboarding), otherwise the Navbar would
  keep showing the stale OAuth-provided name after an edit.

**MongoDB Atlas Vector Search on the free M0 tier is confirmed working**
(you tested it) — the earlier open question from Phases 7/9 is resolved,
docs updated accordingly.

## ⚠️ Branch note — three branches now stacked, none pushed

This sandbox still has no GitHub credentials (`git push` fails with
"could not read Username", `gh` isn't installed) across every session so
far. Three branches now need pushing **in this order**, each stacked on
the last:

```bash
git push -u origin feature/foundation-auth-invitations       # Phases 0–2
git push -u origin feature/drive-ingestion-report-generation # Phases 4–9
git push -u origin feature/lead-capture-profile-editing       # Phases 10–11
```

Open PRs in the same order, each against the previous branch (or wait for
each merge and retarget the next at `main`) — otherwise later diffs
include earlier phases' changes too.

## Verified this session

- `npx tsc --noEmit` and `npm run lint` — clean.
- `npm run build` — succeeds, all new routes registered
  (`/api/widget/lead`, `/dashboard/leads`, `/dashboard/profile/edit`).
- `node --check public/widget.js` — valid syntax.
- curl smoke tests: CORS preflight on `/api/widget/lead` (204 with correct
  headers); missing-field and invalid-email validation both 400 without
  touching the database; unauthenticated `/dashboard/leads` and
  `/dashboard/profile/edit` both 307-redirect to `/signin`.

## Not verified — same underlying gap as every prior session

No browser automation tool and no real end-to-end credentials flow
available in this sandbox, so still unverified in an actual browser:
submitting the lead form and seeing it land in `/dashboard/leads`; editing
a profile name and confirming the Navbar updates without a full
sign-out/in; the full OAuth round trip end-to-end. Manual verification
checklist for you:

1. Visit `/dashboard/profile/edit`, change your name, save — confirm the
   Navbar and profile page show the new name immediately (no re-login
   needed).
2. Load a page with the widget embed snippet (see `/dashboard/knowledge-base`
   for the exact `<script>` tag), submit the lead form, confirm it shows up
   at `/dashboard/leads` and the form doesn't reappear on reload.
3. Ask the dashboard assistant and the public widget each a question,
   confirm answers are actually grounded in your data (now that the Atlas
   index is confirmed working).

## Next up — nothing in the original roadmap; possible follow-ups

`docs/PRE_BUILD_PLAN.md` has no more phases. If you want to keep going,
candidates raised along the way (none started, no code exists for these):

- Move report generation off the synchronous webhook request path (noted
  as a known limitation since Phase 4) if Vercel's function timeout
  becomes a real problem.
- A job queue for embeddings/report generation instead of inline
  best-effort try/catch.
- Manual/admin UI for organization-level settings beyond what
  `/dashboard/settings` already covers (e.g. renaming the organization).
