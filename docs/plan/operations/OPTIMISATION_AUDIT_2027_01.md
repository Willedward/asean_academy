# Optimisation audit and 100-student load test (1 Jan 2027)

Laptop only: a throwaway local Postgres 16 cluster (deleted afterwards), the API in test mode
(one uvicorn process, pool on, max 10 connections), `scripts/load_test.py` as in
[LOAD_TEST.md](LOAD_TEST.md). The live site and database were not touched. Local numbers have
no network between the API and the database; on Render to Supabase every query adds a round
trip, so the query counts below matter more than the local milliseconds.

## Load-test results

| Run | req/s | p50 | p95 | p99 | max | 5xx / transport |
|---|---|---|---|---|---|---|
| 100 realistic (5–30 s think, 300 s), before | 11.8 | 12 ms | 38 ms | 235 ms | 6483 ms | 0 / 0 |
| 100 realistic, after | 11.7 | 11 ms | 17 ms | 24 ms | 232 ms | 0 / 0 |
| 100 `--fast` stress (120 s), before | 88.7 | 18 ms | 1183 ms | 3678 ms | 6875 ms | 0 / 0 |
| 100 `--fast` stress, after | 105.1 | 15 ms | 58 ms | 114 ms | 197 ms | 0 / 0 |

Only expected errors: `403` on give-up (free weekly worked solutions used up) and on hints
during checkpoints. No 409/422/429/5xx.

Per endpoint, realistic before → after (p95 ms): learning home 3429 → 23, course map 157 → 23,
`/me` 51 → 11, start session 242 → 17, next question 18 → 15, attempts 22 → 18, progress 15 → 12.
Stress after (p95 ms): learning home 118, course map 107, next 52, attempts 61, start session 80.

Pool (psycopg_pool counters): realistic after: 25,053 checkouts, 13 queued, 1 ms total wait.
Stress: before 58,092 checkouts, 2,586 queued, 41.2 s total wait; after 81,793 checkouts,
2,659 queued (3.3%), 9.6 s total wait. About 6 connection checkouts per request.

### Why "before" was slow: cold content load, not the database

The first learner request after a test-mode start builds the content reports
(`CourseCatalogue.reports`, about 6.1 s on the laptop). Every student arriving during that time
waited behind it, which is the whole learning-home p95 of 3.4 s and most of the stress tail.
Hosted APIs (preview/production) already pay this at start-up (`verify_database_content` reads
`expected_content`) before the health check passes, so real students do not see it. The load
test now sends one untimed warm-up request first. A warm run of the old code for 60 s under
`--fast` gave p95 175 ms / p99 312 ms, so the remaining stress gain comes from the query change
below and run-to-run noise; the CPU of one Python process (about 100 req/s) is the ceiling.

## Queries and response sizes per hot endpoint (stress run)

| Endpoint | SQL statements / request | Response bytes | gzip bytes |
|---|---|---|---|
| `GET /me` | 7 | 687 | 420 |
| `GET /learning-home` | 31 | 24,400 | 2,700 |
| `GET /courses/{key}/map` | 25 | 57,300 | 12,400 |
| `GET /practice-sessions/{id}/next` | 27–30 | 1,050 | – |
| `POST /practice-sessions` | 41 | 185 | – |
| `POST /attempts` | 35–38 | 250 | – |
| `GET /progress` | 25 | 24,000 | 2,500 |
| `GET /lessons/{key}` (not in the load test) | – | 33,000 | 7,900 |
| `GET /courses` | – | 21,900 | 3,700 |

Statement counts include, per connection checkout, `DISCARD ALL` (pool reset),
`pg_advisory_xact_lock` and `set_config('request.jwt.claim.sub')`: 6–7 checkouts per request
means about 18–20 of those statements are setup. No classic N+1 (a query per row in a loop)
was found on these paths; each query ran once except the setup pair and the lesson-progress
query, which runs twice in `next` and `attempts`.

Indexes: every hot WHERE/JOIN column already has one (`question_progress (student_id, …)`,
`practice_sessions (student_id, status, created_at)` and the two partial active-session
indexes, `session_questions (practice_session_id, …)`, `attempts (session_question_id, …)`,
`course_enrolments (student_id, …)`, `api_rate_limit_counters (policy_key, subject_hash)`).
`pg_stat_statements` showed all statements under 0.6 ms mean; the sequential scans seen are on
tables of under 3,000 rows where Postgres prefers them. No index migration was needed, so none
was added.

## Changed (this commit)

1. **Question selection reads only the candidates' progress**
   (`postgres_practice.py::_select`). It used to load the learner's entire `question_progress`
   history on every question served, even when the session has a fixed question list (every
   lesson session) and the rows were thrown away. Now the query runs only for adaptive
   selection (checkpoints, outcome pools) and is limited to the candidate keys.
   - Lesson sessions: one query and its rows removed per served question. It was the most
     expensive statement by total time in the warm stress run (378 ms of about 3.5 s of DB time,
     1,715 calls, 37 rows each); after the change it did not run at all in the load test.
   - A learner with a full history (2,841 rows) on a checkpoint: rows returned 2,841 → 12,
     execution 1.3 ms → 0.85 ms, and about 170 kB less sent to the API per question.
   - Test: `tests/test_practice_selection_postgres.py` (a due retry inside the pool still wins
     with `required_retry`; history outside the pool is ignored).
2. **Load test warm-up** (`scripts/load_test.py`): one untimed `GET /learning-home` before the
   clock starts, so local numbers are not dominated by the test-mode content load.

Checks: `ruff check src tests scripts` clean; `test_practice_selection_postgres`,
`test_practice_revisions_postgres`, `test_b2_postgres`, `test_b3_postgres`,
`test_postgres_stage4`, `test_review_queue_postgres`, `test_load_test_script` pass on a
disposable migrated and imported database (25 tests).

## Reported only (bigger changes, decide before doing)

1. **One transaction per request.** Each request checks out 6–7 connections, each with
   `DISCARD ALL` + advisory lock + `set_config`. On Supabase every statement is a network round
   trip, so this is roughly 20 extra round trips per request; with 2–5 ms each that is 40–100 ms
   per request and the largest hosted latency cost. Passing one connection through the
   repository calls (identity, enrolment, progress, practice) would cut it to one setup. Medium
   refactor touching every repository; needs its own plan and tests.
2. **Pool size under stress.** 3.3% of checkouts queued at 100 req/s with `POOL_MAX=10`. Fine
   for a realistic class (13 queued of 25,053). Item 1 would fix this too; otherwise raise
   `ASEAN_ACADEMY_DB_POOL_MAX` only within the Supabase pooler limit.
3. **Duplicate lesson-progress query** in `next` and `attempts` (runs twice per request). Small;
   cache it for the request once item 1 gives one connection.
4. **Learning home carries the whole 52-lesson progress list** (23.5 kB of its 24.4 kB), the
   same list `/progress` returns. If the web home does not draw every lesson, a summary would
   cut most of the bytes. Needs a web check.
5. **Course map 57 kB per open** (12 kB gzip), per learner because progress is applied. Could
   split the static part (cacheable per course revision) from the learner's states.
6. **ETag / Cache-Control on lessons and the course registry.** The API sends no cache headers
   (only `private, no-store` on review paths), and the web proxy
   (`apps/web/src/app/api/v1/[...path]/route.ts`) fetches with `cache: "no-store"`, forces
   `private, no-store` and forwards only an allowlist of headers. An API ETag would therefore
   save nothing until the proxy forwards `If-None-Match`/`ETag` and stops forcing `no-store`
   for those paths. Worth doing for `GET /lessons/{key}` (33 kB, unchanged per revision) and
   `GET /courses`; a web + API change, not done here.
7. **Compression.** The API has no GZip middleware. A Render community answer from Render staff
   says Render compresses responses with Brotli by default, so the browser-facing bytes are
   likely already compressed; whether Render bandwidth is billed before or after compression is
   not confirmed. Check the Render bandwidth page after a day of the beta before adding
   middleware (which would also need a BREACH review for authenticated JSON).
8. **Web bundles** (`pnpm build`, Next 16 / Turbopack; landing and first lesson skipped as
   another helper is tuning them). Route-specific client JS, gzip: `/home` 375 kB (1.5 MB raw),
   practice 167 kB, admin 155 kB, lesson 149 kB, maths mocks 129 kB; median route 40 kB. `/home`
   carries one 871 kB chunk (the Living Islands screens with motion/audio code) and KaTeX
   (259 kB raw) up front. Splitting the islands screens with `next/dynamic` and loading KaTeX
   only where maths is drawn would roughly halve `/home`. Web change, not done here.
9. **Cold start in test mode** (6 s content load on the first request). Only affects local
   runs and E2E; hosted starts pay it before the health check. Leave as is.
