# Content synchronization and administrator dashboard

The introductory milestone metadata below is historical. For the December review-service
incident and its local correction, see [Review-service reliability](#review-service-reliability--1-december-2026).

**Branch:** `feature/content-review-publication`
**Required migrations:** through `202609280010_content_review_workflow.sql`
**Current authored catalogue:** `g3-sec1-math` revision 2; 40 N1 draft questions.

## Delivered

1. Startup and readiness validation compare course, lesson and question revision
   hashes/statuses against imported PostgreSQL content. Missing imports no longer
   wait for the first learner lesson request to fail.
2. Repeatable development bootstrap previews and applies pending migrations and
   question/course imports using the saved API connection.
3. Academic administrators can preview and confirm safe forward course-pin changes.
   Active sessions and incompatible lesson evidence block changes; accepted changes
   preserve learner records and append an audit event.
4. A protected admin interface connects the existing analytics, invitations, role,
   audit and operational APIs.
5. CI and release verification now import content into disposable PostgreSQL and run
   database tests instead of silently skipping them for lack of TEST_DATABASE_URL.
6. A protected review queue adds safe student preview, separate Mathematics and editorial decisions, append-only release requests and an automated release gate.
7. [Architecture diagrams](../platform/BETA_ARCHITECTURE.md) explain current services, workflows,
   data relationships, release sequencing and future integrations.

## Run locally

From `/home/william/asean_academy`:

```bash
corepack pnpm bootstrap:api
corepack pnpm bootstrap:api --apply
```

The first command previews pending migrations. If the schema is already current,
it also rehearses imports inside a rolled-back transaction. If migrations remain,
it validates local content and lists the plan; import rehearsal follows schema
application. The second applies migrations and imports. A repeat run is safe.

Bootstrap:
- loads `services/learning_api/.env.local` through the existing dev configuration;
- refuses non-development environments;
- rejects migration gaps, unknown newer migrations and unreviewed destructive SQL;
- uses transaction-scoped advisory locks compatible with transaction pooling;
- commits each migration together with its migration-ledger row;
- commits question/course imports together after validation;
- accepts identical immutable revisions and rejects conflicting content;
- leaves passwords, student attempts, invitations, roles and enrolment pins alone.

If connection settings are absent, run `corepack pnpm setup:api` once. Do not keep
resetting a password to resolve a missing migration or content import. Authentication,
network connectivity, schema version and content synchronization are separate checks.

Restart the existing API terminal with Ctrl+C, then:

```bash
corepack pnpm dev:api
```

In the web terminal:

```bash
corepack pnpm dev:web
```

Reuse an already running web server on port 3000 rather than launching a second one.

- Student course: <http://localhost:3000/learn>
- Admin dashboard: <http://localhost:3000/admin>
- Users and course updates: <http://localhost:3000/admin/users>
- Content review: <http://localhost:3000/admin/content>
- Database/content status: <http://localhost:3000/admin/operations>
- Readiness: <http://localhost:8000/api/v1/ready>

Sign in with the existing academic-administrator Google account. No separate shared
admin password or hard-coded admin credential is introduced.

## Review-service reliability — 1 December 2026

**Status: both fixes are deployed and the hosted G1 preview passed.** PR #707
backported the review and diagram worker changes to the existing integration branch.
Render first deployed `a9b39d4c` at 22:08 Singapore time and automatically deployed
the same revision at 22:19. The broader rehearsal candidate remains separate.
The active deployment was `dep-dc7ddcutlv9c73fejca0` when checked.

Render recorded new five-second health-check failures at 22:25 and 22:28 after
the automatic deploy. The queue eventually loaded, but a G1 diagnostic batch
filter stalled. Free compute provides 0.15 CPU and 512 MB. The dashboard did
not expose CPU or memory usage on this tier, so the incident remains
unattributed to memory or an actual process restart.

PR #708 caches the expected content hashes and review item fingerprints for each
validated source snapshot. Readiness still checks the live database on each request,
and review requests still fetch current decisions. All five GitHub checks passed.
Render started deploying merge `51fb4b64` at 22:54 Singapore time in
`dep-dc7dvdbm8hqs73fu6sj0`. On local tests with in-memory
database rows, warm content checks fell from about 163 ms to 0.5 ms, and warm
review item assembly fell from about 335 ms to under 1 ms. With disposable
PostgreSQL and four concurrent warm previews, the slowest preview fell from
1,600 ms to 19 ms and the simultaneous readiness check from 1,600 ms to 31 ms.
Cold review catalogue validation remains a substantial one-time cost. These
measurements exclude the Render network and instance constraints.

The follow-up went live at 22:57. Render recorded HTTP 200 for the first G1
bulk preview in 49,183 ms and its next refresh in 26 ms. Readiness took between
89 ms and 277 ms before that preview, rose to 3,303 ms while the review catalogue
loaded, then returned to about 85–170 ms. A public probe during catalogue loading
confirmed the exact release, current schema and content in 1,079 ms. The
dashboard showed no post-deploy instance failure in the initial observation.
A first preview can still take about a minute after the API process restarts.
The same browser packet refreshed again at 23:07. The API logged HTTP 200 in
33 ms. The browser stayed busy longer before completing, so the API timings
should not be used as a browser latency estimate.

Ten public readiness probes from 23:00 to 23:09 all returned HTTP 200 in
190–412 ms on the same instance. Later samples have gaps. At 23:23 the same
revision responded in 238 ms on a different instance. A 23:32 probe reached its
eight-second client timeout. A subsequent check returned HTTP 200 in 295 ms on
`51fb4b64` with database, schema and content ready. The dashboard did not
respond to the follow-up browser check, so the cause of the late timeout and
the later instance changes remains unconfirmed. The source and HTTP profile
results are in the private local reliability evidence folder.

PRs #707–#712 are merged into the rehearsal candidate on local branch
`rehearsal/reconcile-integration-dec02` (`447f82c0`, 2 December). The merge keeps
#708's caches and the candidate's tuple and dict row support. It passed 574 API unit
tests and 177 PostgreSQL tests on a disposable database. It does not yet include
#713. The branch is not pushed and has no GitHub CI or web test run yet.

Before PR #707, Render logged repeated five-second readiness failures. A bulk
preview completed in 42,307 ms while a readiness request took 41,196 ms. Its async
handler directly ran synchronous source validation and database work on the event
loop. This could prevent unrelated HTTP requests from completing. Memory exhaustion
was not established, and the screenshot's individual request ID was not correlated.

The correction makes all nine content-review handlers and the diagram handler
synchronous FastAPI endpoints, so their work uses the worker pool. The existing
per-catalogue initialization lock now also coalesces Maths review validation, Maths
batch indexing, English review validation and English authoring batch validation.
Validation failures remain retryable rather than cached as success. Database roles,
review decisions, revision/fingerprint checks and asset permissions are still checked
through the existing paths. No content approvals, source revisions, migrations,
hosting settings, health-check timeouts or HTTP caching policies change in this fix.

Local measurements used actual HTTP application handlers, disposable PostgreSQL and
synthetic staff credentials. Learner content was verified first, matching production
startup; review content remained cold. All measured requests returned HTTP 200:

| Scenario | Preview maximum | Health maximum | Readiness maximum |
| --- | ---: | ---: | ---: |
| One cold four-item preview | 5,777 ms | 101 ms | 371 ms |
| Four concurrent warm previews | 1,456 ms | 3 ms | 1,412 ms |
| Four concurrent cold previews | 7,049 ms | 86 ms | 525 ms |

These are local development-machine measurements, not a Render capacity guarantee.
The shared worker pool and CPU remain finite. Free-service idle wake-ups, database
latency and resource contention can still cause delays; this correction addresses the
confirmed blocking handler and duplicate cold initialization paths.

Verification covers 26 responsiveness/catalogue/health tests, 41 existing admin,
course and English-review tests, and seven real-database review/diagram-security
tests. The bulk-preview responsiveness regression fails on archived deployed code
and passes on the correction. The additional browser regression opens
`g3-sec1-g1-diagnostic-b001`, scrolls through all four diagrams, refreshes the packet
and verifies the review-submission button stays disabled. It records no decisions.
Private local evidence is under `.local/integration-rehearsal-2026-12-01/reliability/`.

Hosted rollout sequence:

1. Confirm the deployment candidate and current remote refs. The rehearsal branch
   includes other changes relative to the hosted SHA; do not treat that entire branch
   as a runtime-only hotfix. Follow the existing migration/import and rollback runbooks
   if deploying the full candidate. A backport must retain catalogue-lock dependencies
   and be tested on its own exact revision.
2. Deploy through the existing preview pipeline and verify the reported release SHA,
   successful startup and readiness. Keep the current readiness checks intact.
3. Open the four-item G1 diagnostic packet, scroll every image into view, refresh it,
   and repeat with concurrent preview requests. Do not submit test approvals.
4. Observe readiness durations, request errors and Render restart events during active
   reviewing for at least 15 minutes. Capture fresh evidence for the deployed SHA;
   investigate any readiness request exceeding Render's five-second limit.
5. If limits persist, measure worker/CPU/memory and database time before tuning. An
   always-on paid instance is a separate owner spending decision. Local verification
   alone does not close this hosted incident.

## Dashboard behavior

Overview shows aggregate counts, students supports search and pagination, student
details show progress evidence, and questions supports outcome/difficulty filters.
Users includes all roles, so an administrator with an enrolment remains discoverable.
Invitations preserve the existing one-time-code creation flow. Audit lists the latest
100 events. Operations displays live database/release status and content-sync status
independently, with request IDs on errors.

Role changes require selection, review and confirmation. Backend rules still reject
self-role changes and removal of the last academic administrator. A database advisory
lock serializes concurrent role changes.

The UI is deliberately a replaceable application surface. The friend's design can
replace it using the generated OpenAPI types and existing API helpers.

## Course revision changes

1. Open Users and roles, search the account and inspect its enrolment.
2. Select **Preview course update**.
3. Read the source/target revisions, active-session count and blockers.
4. When allowed, enter the reason and select **Confirm course update**.

The request includes the preview's expected source revision and target content hash.
The backend acquires the learner lock and repeats all checks. A stale preview returns
409 and requires a fresh preview. It updates the enrolment and writes the audit event
in one transaction.

This operation never discards a session, resets progress or rewrites an attempt.
If an active session exists, finish it before trying again. If progress belongs to
a changed/removed lesson revision, the update is refused; that evidence needs an
explicit migration policy. There is intentionally no bypass checkbox.

The API serves one bundled catalogue. This is not a complete historical-catalogue
implementation. Resuming sessions across question-revision changes still needs
compatibility validation; keep required question versions available.

## Endpoint access

All endpoints are under `/api/v1/admin`.

| Endpoint | Method | Required role |
| --- | --- | --- |
| `/analytics/overview`, `/analytics/questions` | GET | content_admin or academic_admin |
| `/students`, `/students/{id}` | GET | content_admin or academic_admin |
| `/invitations`, `/audit-events` | GET | content_admin or academic_admin |
| `/invitations`, `/invitations/{id}/revoke` | POST | content_admin or academic_admin |
| `/users` | GET | academic_admin |
| `/users/{id}/role` | PATCH | academic_admin |
| `/users/{id}/curriculum-preview` | GET | academic_admin |
| `/users/{id}/curriculum-migration` | POST | academic_admin |
| `/content`, `/content/{kind}/{key}/preview` | GET | content_admin or academic_admin |
| `/content/{kind}/{key}/reviews` | POST | editorial: either admin; Mathematics: academic_admin |
| `/content/{kind}/{key}/lifecycle-requests` | POST | academic_admin |
| `/operations/status`, `/operations/content` | GET | academic_admin |

Student accounts cannot access these APIs. Backend authorization remains authoritative
even if a user manually enters an admin URL.

## Verification

Run against a disposable database, never a live student database:

```bash
# DATABASE_URL and TEST_DATABASE_URL must point to the disposable instance.
bash scripts/validate_migrations.sh
uv run --project services/learning_api --locked question-bank catalogue-import-db
uv run --project services/learning_api --locked question-bank course-import-db
uv run --project services/learning_api --locked pytest services/learning_api/tests
corepack pnpm ci:web
```

The bootstrap integration test needs CREATE DATABASE permission and creates/drops a
separate uniquely named test database. Tests cover preview without schema writes,
fresh migrations/imports, repeat runs, unknown migration refusal, content mismatches,
role restrictions, stale course previews, active-session blockers and preservation
of incompatible progress. UI tests cover confirmation, blocked migration display,
query filters and independent operational errors.

## Remaining boundaries

- N1 mathematical/editorial review and videos are still pending.
- Only Lesson 1 currently has the new draft notes; the other lesson bodies are placeholders.
- Conversational AI tutoring, content editing/uploading, historical metric storage,
  full audit browsing/export and historical catalogue serving are separate work.
- Actual hosted rollout/Google browser sign-in requires checking the real deployment
  and user session. Local test success does not prove externally configured hosting.
- This milestone does not move existing users to a new course revision automatically.

## Verification record — 27 September 2026

- Learning API: 59 tests passed with disposable PostgreSQL enabled.
- Question-bank domain: 28 tests passed.
- Web: 23 tests passed; lint, TypeScript, contract generation and production build passed.
- Migration safety, repository whitespace and documentation links passed.
- The configured hosted development database received migration 009 and replay-safe
  content imports. A second preview reported no pending migrations.
- Running local API readiness returned database ready, schema current and content current.
- Existing academic administrator role verified. Its revision-1 enrolment has one
  active practice session; migration remains blocked until it is resolved. Enrolment,
  attempts and credentials were not changed by bootstrap.
- Browser OAuth login and the actual production rollout were not independently tested
  in this milestone; external configuration still needs a hosted smoke check.
