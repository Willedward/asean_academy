# Preparation follow-up 3 — startup and readiness performance

Implemented locally on **25 November 2026**, after [English review coverage](ENGLISH_REVIEW_COVERAGE_2026_11_25.md)
and [usage/cost extraction](../billing/AI_USAGE_COST_EXTRACTION_2026_11_25.md). William requested cold,
warm and concurrent measurements, a cause for the earlier test-mode timeout and removal of
confirmed duplicate work while preserving all checks. No deployment, content revision,
academic approval, migration, provider activation or timeout relaxation is included.

## Finding and narrow fix

The [Priority 15 observation](AUTHORITATIVE_LAUNCH_READINESS_2026_11_18.md) was reproducible:
test-mode startup intentionally skips `verify_database_content`, leaving the source catalogue
uninitialised until the first readiness request. Concurrent sync request handlers raced through
`cached_property` and independently validated the same Maths/English source snapshots.

An initial direct catalogue experiment took **3.636 s** for one cold caller versus
**12.771–12.808 s** for four callers. Maths validation ran eight times rather than two
(one per course), and English validation four times rather than once. The HTTP experiment
then reproduced four five-second read timeouts in test mode.

**This does not establish a production timeout defect.** The existing non-test lifespan
validates imported content before accepting traffic. The local **preview** experiment
exercised that path and passed its first concurrent requests before the fix. Preview with
drafts in a synthetic database is not actual production configuration or hosted acceptance.

`CourseCatalogue.reports` and `english_learner_report` now use a per-instance re-entrant lock
around their existing lazy cached evaluation. A waiting request rechecks the cache and uses
the successfully validated snapshot. Nested catalogue access is safe; independent app
instances have independent locks. Failures are not cached as success and remain retryable.
The validators, their inventories/content/asset checks and the valid-result tests are unchanged.

The change does **not** cache readiness responses, database rows, successful sync results,
schema checks or content hashes. Every readiness request still checks live database schema,
review-kind constraints, protected-answer permissions, exact imported revisions, hashes and
publication statuses, including English questions/passages. The rolling-deploy allowance for
historical imported revisions is unchanged. Test-mode startup is still lazy; non-test startup
still refuses unsynchronised imports. No readiness success TTL or bypass was added.

## Local measurements

Baseline runtime: `8cda66d2`. The comparison uses fresh API processes for each scenario,
one worker, loopback Uvicorn/HTTP, the same fully migrated synthetic PostgreSQL database
and the unchanged draft Git content. Each case measures application import/factory/startup,
first requests, three warm sequential requests, four warm concurrent requests and concurrent
health probes. Every client has the existing **five-second timeout**.

| Scenario | Before | After |
| --- | --- | --- |
| Test: first readiness, one caller | 3.936 s, 200 | 3.431 s, 200 |
| Test: first readiness, four callers | All four timed out at 5.02–5.05 s | All four 200 in 3.906–3.908 s |
| Preview: startup until accepting traffic | 3.417–3.571 s | 3.377–3.414 s |
| Preview: first readiness, one caller | 188 ms | 186 ms |
| Preview: first readiness, four callers | 681–692 ms | 687–694 ms |
| Warm sequential, across cases | 174–205 ms | 172–180 ms |
| Warm concurrent, across cases | 614–692 ms | 615–676 ms |

After the fix, **all 46 measured HTTP requests** (38 readiness and eight health) returned
200 with matching request IDs. In the cold four-request test case, Maths validators dropped
from **8 to 2**, English from **4 to 1**. The content-sync function still ran **four times**;
both runs hashed **7,904 Maths questions, 348 lessons, eight courses and 856 English questions**
for those four requests. This is removal of repeated source initialization, not fewer
database/content checks. Warm source validation remained cached as before.

Machine-readable measurements and runtime-file fingerprints are in
[the comparison artifact](STARTUP_READINESS_PROFILE_2026_11_25.json). `main.py` and
`content_sync.py` have identical before/after hashes. Raw local reports/logs live under
`/private/tmp/nextscholar-startup-profile/`, outside Git. The quoted post-fix data comes from
`after-isolated.json`; an earlier run overlapped unit tests and was excluded from the isolated
timing comparison. Instrumentation counts calls and wall time, not exclusive CPU time.

These are **one local sample per fresh-process scenario**, not a p95/p99 estimate or an SLA.
The operating-system file cache was uncontrolled, so “cold” means a fresh process/source
cache, not a disk-cold host. Local hardware, synthetic data and loopback networking do not
establish hosted latency. Single-caller cold work still takes seconds; the fix does not
remove the actual validation cost. Processes/workers each validate their own source snapshot.

## Repeatable profiler

`services/learning_api/scripts/profile_readiness.py` starts/stops local servers and spawns
one fresh Python process for each of `test-1`, `test-4`, `preview-1`, `preview-4`. It records
timings, work counters, statuses, nonce/request-ID matches, the Git base/dirty state and
hashes of the measured runtime files. It never invokes a provider or imports/changes data.
The target must be an explicitly selected, already migrated/imported **loopback synthetic
database**; remote targets are refused. Stdout/errors omit database URLs and source payloads.
The private JSON output is created with 0600 permissions and must not already exist.

```sh
# PROFILE_DATABASE_URL must already contain the authorised synthetic loopback URL.
UV_CACHE_DIR=/private/tmp/nextscholar-reconcile-uv-cache \
uv run --project services/learning_api --locked python services/learning_api/scripts/profile_readiness.py \
  --database-env PROFILE_DATABASE_URL \
  --output /private/tmp/nextscholar-readiness-profile-new.json
```

Run without concurrent imports/tests/profilers for comparable timings. This is a measurement
tool: exit 0 means the experiment completed, including explicit timeouts/non-200 outcomes;
inspect every request before concluding success. Worker/orchestration errors return 2.
It is intentionally not a timing-threshold CI gate: shared runners would add noise. Its
deterministic race/failure/freshness regressions are collected by the existing CI suites.

## Verification and post-finals acceptance

The new deterministic race regression failed on the baseline (**four validations of each
stub source**) and passed after the fix (**one each**). Additional tests cover failed-source
retry and independence between catalogue instances. Existing startup rejection/content-sync
tests remain required. Real PostgreSQL tests warm readiness and then independently change
a Maths hash, an English status, a passage revision, a review-kind constraint and an answer
table grant; each must cause the very next request to return 503.

Verification passed: **439 API unit tests** in the full non-PostgreSQL run (380.84 s), **two
additional profiler remote-target guards** tested separately, **21 PostgreSQL cases** spanning
new freshness, existing security and readiness adapters (71.83 s), and **26 operations/workflow
checks**. The focused initialization/content-sync/health suite passed 16 tests; the final
initialization/profiler guard run passed six. Python lint/format, documentation links, comparison
artifact assertions and whitespace checks passed. The full PostgreSQL suite and web build were
not rerun: no web/API contract/schema changes were made. The measured baseline/isolated-after
HTTP experiments are separate from correctness tests and do not publish or approve content.

After 28 November, measure the exact hosted candidate and chosen instance size: process
startup to acceptance, first request after idle/suspend, warm requests and concurrent
health/readiness with intended worker/process counts and realistic database latency. Retain
the five-second external probe budget and fail-closed gates; record failures explicitly.
Measure repeated samples and sustained traffic before setting a p95/p99 target, readiness
probe schedule or capacity promise. Check host startup grace/resource limits separately.
No further caching or timeout increase is justified by this local experiment alone.
