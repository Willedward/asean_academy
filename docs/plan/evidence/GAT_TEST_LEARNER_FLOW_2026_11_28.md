# Follow-up 9 — synthetic GAT API and learner flow

Implemented locally on **28 November 2026**, following GAT administration checkpoint `fa9978c2`.
This is follow-up 9 in the new preparation queue, not the original priority 9 essay foundation.
It exercises the existing GAT persistence with a dedicated test-only HTTP and browser surface.
It does not complete the educator-owned GAT release milestone.

## Delivered flow

Open `/gat-test` in an explicitly configured local test environment. The landing page lists
three synthetic forms (practice, baseline and endline), each containing two fixture questions,
and the signed-in test learner's saved sessions. Starting returns a server-pinned session and
navigates to `/gat-test/{session_id}`. No normal learner navigation or subject access was enabled.

The session screen offers radio answers, autosave, saved-answer counts, a countdown, refresh/resume,
explicit submission confirmation and a frozen weighted result with family totals. All pages label
the content and results as synthetic software verification, with no readiness bands or official
equivalence claim. The existing foundation's one-baseline/one-endline/one-active-practice rules
are labelled **test policy**, not new business decisions.

### Saving, timing and interrupted requests

- Saves send the session-wide expected revision and a fresh idempotency key. Only one mutation
  runs in the tab at a time. The selected radio remains visible while its save is unconfirmed;
  confirmed-answer counts continue to reflect server state.
- A lost response retains the exact key, choice, position and expected revision in component
  memory. **Retry same save** sends those exact values, including after expiry. The repository's
  replay path performs no new write. The UI then reads the latest session rather than assuming
  an old replay receipt is the latest state.
- Conflict/expiry/submission errors require an explicit **load saved answers** action. The UI
  never silently overwrites another device's answer with a newer revision. Submission remains
  disabled until the unconfirmed save is reconciled or explicitly discarded by loading server state.
- A submit response lost in transit can be retried; the existing repository returns the same
  frozen result. The reload action can also recover it. Questions remain disabled while a
  submission outcome is uncertain.
- The visible timer uses the server's deadline/time, a conservative request-start anchor and
  monotonic elapsed time. The server remains authoritative. Expiry disables new choices but
  permits resume/submission of previously saved answers; unanswered items score zero.
- Unconfirmed answers are not written to local/session storage. Leaving or reloading can discard
  an unconfirmed choice; the UI explains this and registers the browser's unload warning. Its
  in-app return link blocks navigation during an unresolved save/submission. Saved answers always
  resume from the database. This is retry recovery, not an offline answer queue.

## HTTP and isolation contract

All routes use `/api/v1/test/gat` and strict generated OpenAPI/TypeScript contracts:

| Method and suffix | Behaviour |
| --- | --- |
| `GET /forms` | Allowlisted synthetic form metadata; `release_authorized: false` |
| `GET /progress` | Authenticated learner's sessions and submitted results only |
| `POST /sessions` | Start/replay, with `form_key` and `Idempotency-Key` |
| `GET /sessions/{session_id}` | Resume own pinned form and saved choices |
| `PUT /sessions/{session_id}/responses/{position}` | Save one choice using expected revision and idempotency key |
| `POST /sessions/{session_id}/submit` | Freeze score; exact replay returns the existing result |

The backend gate returns 404 unless **all** of these hold: environment `test`, explicit
`ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED=true`, configured test authentication, no development
identity fallback, and an explicit loopback database whose name includes `test` or `e2e`.
Remote host addresses, connection-service overrides and remote inherited `PGHOSTADDR` are rejected.
The normal test application uses signed E2E tokens. Identity always comes from the verified token,
not request data. Cross-learner read/save/submit returns 404. Existing learner limits cover starts,
saves/submits and reads; retry headers are preserved. The test surface does not grant live
enrolment, consent, entitlement, retake or endline eligibility.

On **every** operation the adapter verifies all seven GAT tables are present and unfiltered, then
compares all current/historical question and form rows against the fixed fixture's exact payloads,
hashes, revisions, roles and current pointers, and checks ordered form mappings. Missing, added,
revised, corrupted or non-synthetic content fails closed. Shared content-table locks keep validation
and the operation in one transaction without an intervening import. Statements have a ten-second
limit. Storage failures return safe unavailable errors rather than raw database details.

Protected correct-choice keys, explanations and provenance never enter HTTP session/result
contracts. Responses, including error paths, use `Cache-Control: private, no-store`; the existing
authenticated same-origin proxy is reused. No new grants or migration are added. The API's existing
required schema floor remains `202611260062`; GAT itself uses migration 55's seven tables.

## Reproducing locally

Use a fresh, migrated disposable loopback database. Normal web readiness also requires the existing
Maths/course/English/diagnostic imports; this change does not relax those checks. The full browser
CI job performs the existing imports and synthetic diagnostic setup, then the new GAT seed.

```sh
# Supply a local URL with test/e2e in its database name; do not use a shared academic database.
TEST_DATABASE_URL="$E2E_DATABASE_URL" uv run --project services/learning_api --locked \
  python services/learning_api/scripts/seed_gat_preview.py

# After normal E2E migration/import setup, seed_e2e.py creates two additional test identities
# when E2E_GAT_PREVIEW=true. They have no live subject enrolment.
E2E_GAT_PREVIEW=true uv run --project services/learning_api --locked \
  python services/learning_api/scripts/seed_e2e.py
E2E_GAT_PREVIEW=true corepack pnpm test:e2e
```

The GAT seed imports only into empty GAT inventory; an existing inventory is verified, never
replaced. It writes six synthetic draft questions and three synthetic draft forms. CI opts into
`E2E_GAT_PREVIEW=true`; Playwright passes the feature flag to both servers. Outside this explicit
opt-in the two GAT browser cases are skipped. To inspect manually, run API/web with environment
`test`, the same valid E2E auth secret, the feature flag on both, and the local database on the API;
use the existing signed test-login mechanism. Production/preview/development pages return not found.

## Verification and limitations

| Check | Result |
| --- | --- |
| Full API unit suite | 536 passed, 174 PostgreSQL cases deselected, 421.32 s |
| Final preview guards + workflow checks | 35 passed (23 preview cases, including one added inherited-connection-override test; 12 workflow checks) |
| Real PostgreSQL | 16 passed: seven new HTTP/schema/fixture cases plus nine existing assessment persistence/concurrency cases |
| Full web suite | 220 passed across 59 files; after final UI changes, all 11 preview/layout cases passed (includes six additional gate cases) |
| Full Chromium suite | All **31 journeys passed in 2.3 minutes**, zero failures/skips/retries, with the GAT opt-in enabled |
| Production web build | Passed; 205 prerendered pages, new session route compiled |
| Static/contracts | ESLint, TypeScript, Ruff lint/format, OpenAPI generation and whitespace checks passed; no pre-existing OpenAPI path/schema changed |
| Restart tooling | 36 tests passed; structural audit passed, while candidate/freshness/missing-observation blockers remain correctly reported |
| GitHub reconciliation | Fetch on 28 November: integration remains `3e6bbade`, fully contained in the local branch |

The full-suite runs used the working tree based on `fa9978c2`, not a clean committed release
candidate. The final guard test was added after the full API suite collected, so its separate
passing result is listed explicitly. Full PostgreSQL coverage and GitHub-hosted CI were not rerun.
Logs were retained in `/private/tmp/nextscholar-p9/`; browser artifacts use Playwright's ignored
output directory. Both disposable E2E databases and per-test databases were removed and the local
PostgreSQL cluster stopped after verification. No shared data or hosted systems were changed.

The first selected browser run caught a pending-radio display issue: the control briefly reverted before save acknowledgement.
The UI now shows the unconfirmed selection explicitly; both selected Chromium journeys pass after
that correction. A strict TypeScript error in new test assertions was also corrected before build.

No actual academic approvals, source-question changes, real publication, live provider calls, new
migrations, payment activation or hosted deployment are part of this task. All database writes
were confined to disposable local databases. Existing Maths/English draft imports and the existing
E2E seeder's fixture-only diagnostic publication were used for combined regression tests; no source
review decision or hosted publication was changed. Historical browser/startup evidence is
not rewritten or relabelled for this candidate; the restart audit must still report mismatches and
missing fresh hosted/release observations honestly.

## Remaining queue and human gates

- Follow-up **10**: test-mode leagues/streaks integration, using explicit synthetic policies.
- Follow-up **11**: essay job orchestration/recovery with simulated providers; live activation gated.
- For real GAT: educator blueprint, original/licensed questions and assets, timing trials, protected
  baseline/endline matching, human academic review, publication and source identity, learner access/
  consent/entitlement/retake policies, production navigation and hosted acceptance. This synthetic
  route must not be promoted by simply changing its gate; integrate those release checks separately.

Read the [GAT foundation](../platform/GAT_ASSESSMENT_FOUNDATION.md),
[administration coverage](GAT_ADMINISTRATION_2026_11_27.md) and
[human action checklist](../HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md) alongside this report.
