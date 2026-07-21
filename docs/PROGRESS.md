# Progress

## Done — Phases 0–9

All on branch `feature/drive-ingestion-report-generation` (stacked on the
still-unpushed `feature/foundation-auth-invitations`, see the branch note
below) — this session added Phases 7–9 on top of the already-committed
Phases 0–6.

- **Phases 0–2**: foundation, Auth.js v5 + org onboarding, member invitations.
- **Phases 4–6**: Google Drive webhook ingestion, AI report generation
  (OpenAI → Gemini → Groq fallback), pending-task comparison.
- **Phase 7 — Dashboard AI assistant**: `src/lib/ai/embeddings.ts` chunks
  and embeds transcripts/reports (OpenAI `text-embedding-3-small`) into the
  `Embedding` collection; a floating chat widget
  (`src/components/ChatWidget.tsx`) on every dashboard page answers
  RAG-only from org-scoped Atlas Vector Search results
  (`src/app/dashboard/assistant/actions.ts`).
- **Phase 8 — Messaging integration**: finished reports trigger
  `src/lib/messaging/notifyReport.ts`, which emails every org member
  (Brevo) and posts to Slack via an Incoming Webhook URL the manager
  configures on `/dashboard/settings`. Never throws — a delivery failure
  doesn't undo the report.
- **Phase 9 — Public widget (knowledge base)**: managers curate
  `KnowledgeBaseDoc` entries at `/dashboard/knowledge-base`, embedded the
  same way as transcripts/reports but tagged `sourceType:
  "knowledgeBaseDoc"`. `public/widget.js` (plain JS, no build step) is
  embeddable on any external site and talks to the public, CORS-open
  `/api/widget/chat`, authenticated via the organization's `widgetKey`.
  That endpoint's vector search is hardcoded to `knowledgeBaseDoc` only —
  it has no code path to reach internal transcripts/reports.

## ⚠️ Action required before any of Phases 7 & 9 will work: Atlas Vector Search index

Both the dashboard assistant and the public widget depend on a
`$vectorSearch` aggregation against the `embeddings` collection, which
requires a manually-created Atlas Search index — **this cannot be created
from application code**, only from the Atlas UI/API. Exact index name and
JSON definition are in `docs/HOW_IT_WORKS.md`. Until it exists, both chat
features will return a generic "something went wrong" — check your
server logs, you'll see the `$vectorSearch`/index-not-found error there.

MongoDB's own docs disagreed with each other on whether the free M0 tier
supports Vector Search at all (one page said yes with a one-index limit,
another said M10+ only) — this app only ever needs one index, so M0
*should* be fine per the more permissive source, but confirm against your
actual cluster before assuming it'll work.

## ⚠️ Branch note — previous branch still hasn't been pushed

Unchanged from last session: `feature/foundation-auth-invitations`
(Phases 0–2) was never pushed — this sandbox still has no GitHub
credentials. This session's work continues on
`feature/drive-ingestion-report-generation`. Push both, in order, when you
have credentials available:

```bash
git push -u origin feature/foundation-auth-invitations
git push -u origin feature/drive-ingestion-report-generation
```

Open the PR for `feature/foundation-auth-invitations` against `main`
first; open `feature/drive-ingestion-report-generation`'s PR against it
(or wait until the first merges, then retarget at `main`).

## Verified this session

- `npx tsc --noEmit` and `npm run lint` — clean.
- `npm run build` — succeeds.
- Dev server smoke tests via curl: `/widget.js` serves (200); CORS
  preflight (`OPTIONS /api/widget/chat`) returns correct
  `Access-Control-Allow-*` headers; `POST /api/widget/chat` with missing
  fields 400s without touching the database; unauthenticated
  `/dashboard/knowledge-base` redirects to `/signin` (307).

## Not verified — needs the Atlas index + a browser + real conversations

- The Atlas Vector Search index doesn't exist yet in this environment (see
  above), so no chat request — dashboard assistant or public widget — has
  actually completed successfully. Everything downstream of "index exists"
  (retrieval quality, RAG answer quality, the embed script rendering
  correctly on a real external page) is unverified.
- Slack/email delivery — needs a real Slack Incoming Webhook URL pasted
  into Settings and a real transcript flowing through ingestion to trigger
  a report.
- Real Drive webhook delivery end-to-end, still blocked on the ngrok
  tunnel you were setting up last session (per your "I'll configure this
  later").

## Next up — Phases 10–11 (final batch)

- **Phase 10 — Public widget: lead capture**. Needs a decision: does the
  lead form gate the chat (must submit before chatting) or sit alongside
  it as an optional CTA? Both are reasonable; this changes the widget
  script and the `Lead` creation flow.
- **Phase 11 — Profile editing**. Straightforward — extend the existing
  read-only `/dashboard/profile` page with an editable name field and a
  server action, following the same patterns already used elsewhere
  (Organization name editing may also belong here for managers).
