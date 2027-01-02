# Load test: many students practising at once

`services/learning_api/scripts/load_test.py` simulates N students (default 100) using the app
the way a learner does: open `/me`, the learning home and the course map, then repeat: follow
the home page's next step (resume a session or start the suggested lesson), fetch the next
question, think, sometimes ask for a hint, answer (about 60% right when the question bank is
on the laptop), sometimes give up, and now and then open `/progress`. Students arrive over a
ramp-up period and think 5–30 s between actions (`--think-min`, `--think-max`; `--fast` means
0.5–3 s, which is a stress test, not a realistic class).

It is a laptop tool. It defaults to a local API at `http://127.0.0.1:8000` and local
load-test learners (`load-NNNN@loadtest.invalid`). It never runs in CI.

## Run it locally

1. A disposable local Postgres with migrations and content, as CI does:

   ```bash
   export DATABASE_URL=postgresql://postgres@127.0.0.1:55434/asean_academy_load
   bash scripts/validate_migrations.sh
   for c in catalogue-import-db course-import-db english-import-db diagnostic-import-db; do
     services/learning_api/.venv/bin/question-bank $c > /dev/null; done
   ```

2. Start the API in test mode with a local E2E signing secret (test mode only; production
   refuses it):

   ```bash
   cd services/learning_api
   export ASEAN_ACADEMY_ENV=test ASEAN_ACADEMY_LOG_LEVEL=WARNING
   export ASEAN_ACADEMY_E2E_AUTH_SECRET=local-load-test-secret-0123456789abcdef
   PYTHONPATH=src:../../question_bank/src .venv/bin/uvicorn learning_api.main:app --port 8000
   ```

3. In another shell with the same variables:

   ```bash
   .venv/bin/python scripts/load_test.py seed-local --database-url "$DATABASE_URL" --students 100
   .venv/bin/python scripts/load_test.py run --students 100 --duration 300          # realistic
   .venv/bin/python scripts/load_test.py run --students 100 --duration 120 --fast   # stress
   .venv/bin/python scripts/load_test.py cleanup-local --database-url "$DATABASE_URL"
   ```

   `seed-local` refuses non-local URLs. To compare with the old connect-per-request
   behaviour, start the API with `ASEAN_ACADEMY_DB_POOL=off`.

## Run it against the testing site (founder only)

Only the testing (staging) site, never production, and not while students use it: it shares
the Supabase project with the review site. Every command needs
`--target https://<testing-api> --i-understand-this-hits-a-shared-database`.

```bash
export SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=...   # testing project
export LOAD_TEST_PASSWORD='<12+ characters>' LOAD_TEST_ADMIN_TOKEN='<your admin access token>'
H="--target https://<testing-api> --i-understand-this-hits-a-shared-database"
python scripts/load_test.py setup-hosted  $H --students 100 --tokens-file /tmp/lt.json
python scripts/load_test.py run           $H --students 100 --duration 300 --tokens-file /tmp/lt.json
python scripts/load_test.py hosted-tokens $H --students 100 --tokens-file /tmp/lt.json  # tokens last ~1 h
python scripts/load_test.py cleanup-hosted $H
```

`setup-hosted` creates confirmed Supabase users `load-NNNN@loadtest.invalid`, an email-bound
free-beta invitation for each through the admin API, and accepts it. The API allows 30 admin
writes per 10 minutes and 60 onboardings per 15 minutes per IP, so the script waits when told
to; 100 accounts take about 35 minutes, once. `cleanup-hosted` deletes every
`@loadtest.invalid` student through Admin's account-deletion flow (preview, then execute),
because attempts are protected by database rules and a plain Supabase user delete would fail;
it leaves the usual deletion audit trail and takes about 70 minutes for 100 accounts (two
admin writes each). Failures are counted — check them in Admin > Students. Locally,
`seed-local` adds a `load-admin@loadtest.invalid` academic admin for `cleanup-local`.
The hosted commands have not been run yet; do the first run with `--students 3`. Keep the
tokens file private.

## Reading the numbers

- **req/s**: requests per second the API answered. 100 students with 5–30 s think time make
  about 5–10 req/s; `--fast` makes 50–100.
- **p50 / p95 / p99** per endpoint (milliseconds): half, 95% and 99% of requests were at least
  this fast. Aim for p95 under 500 ms on the testing site at 100 realistic students.
- **statuses / errors**: expected ones are `403` on give-up (the free plan's weekly worked
  solutions are used up) and on hints during a checkpoint (checkpoints allow none), occasional `409` (lesson locked or a session already open) and `422`
  on a hint stage the question does not have. `429` means a rate limit; `5xx` or `transport`
  errors (timeouts, refused connections) are real problems — look at the API logs.
- Local numbers include no network to Supabase; hosted latency adds the Render-to-Supabase
  round trips, so expect it higher.

## Connection pool settings

The API now borrows database connections from a pool (`learning_api/db.py`) instead of
connecting for every query. Environment variables on the API service:

| Variable | Default | Meaning |
|---|---|---|
| `ASEAN_ACADEMY_DB_POOL` | `on` | `off` goes back to one connection per checkout |
| `ASEAN_ACADEMY_DB_POOL_MIN` / `_MAX` | 1 / 10 | connections per API process; keep MAX below the Supabase pooler's pool size minus what the review site and workers use |
| `ASEAN_ACADEMY_DB_POOL_TIMEOUT` | 10 | seconds a request waits for a free connection before failing |
| `ASEAN_ACADEMY_DB_POOL_MAX_IDLE` | 300 | idle extra connections close after this |
| `ASEAN_ACADEMY_DB_POOL_MAX_LIFETIME` | 1800 | connections are replaced after this |
| `ASEAN_ACADEMY_DB_CONNECT_TIMEOUT` | 10 | seconds to open one connection |

## First local results (17 Dec 2026)

Laptop, one uvicorn process, local Postgres 16 (connecting costs a few ms here, against
50–150 ms to Supabase, so the hosted gap will be larger), 100 students, no 5xx or transport
errors in any run:

| Run | Pool | req/s | p50 | p95 | p99 |
|---|---|---|---|---|---|
| realistic (5–30 s think, 180 s) | on | 10.9 | 13 ms | 22 ms | 30 ms |
| realistic (5–30 s think, 180 s) | off | 11.4 | 43 ms | 94 ms | 131 ms |
| `--fast` stress (120 s) | on | 102.7 | 23 ms | 234 ms | 632 ms |
| `--fast` stress (120 s) | off | 51.7 | 929 ms | 1448 ms | 1710 ms |

## One connection per request (2 Jan 2027)

The hot learner routes (`/me`, learning home, `/progress`, course map, lesson, practice start /
resume / next / attempts / hints / give-up) now borrow one pooled connection for the whole
request and run their repository blocks in one transaction, one savepoint per block
(`db.RequestConnection`; opt in with `connect(..., shared=True)` in the repository and
`dependencies=[SharedRequestConnection]` on the route). The learner lock and `set_config`
claim run once per request; the transaction commits before the response is sent. Other
routes, workers and scripts are unchanged.

Laptop, fresh migrated and imported database for each run, 100 students, no 5xx or transport
errors (only the expected 403s on give-up and checkpoint hints):

| Run | Code | req/s | p50 | p95 | p99 | checkouts / request | SQL statements / request |
|---|---|---|---|---|---|---|---|
| realistic (180 s) | before | 11.5 | 15 ms | 25 ms | 39 ms | 5.2 | 38.4 |
| realistic (180 s) | after | 11.5 | 9 ms | 13 ms | 16 ms | 1.0 | 23.6 |
| `--fast` stress (120 s) | before | 107.0 | 13 ms | 39 ms | 104 ms | 5.2 | 38.8 |
| `--fast` stress (120 s) | after | 107.3 | 11 ms | 23 ms | 34 ms | 1.0 | 24.2 |

Checkouts counted as `DISCARD ALL` calls (one per returned connection) in
`pg_stat_statements`. About 15 fewer statements per request means about 15 fewer
Render-to-Supabase round trips.
