# Priority 15 — direct launch-readiness observations

Implemented locally on 18 November 2026 after Priority 14 (`3fc42d9e`). This adds
read-only evidence adapters to the existing report. It does not approve source
content, deploy code or activate a provider, payment gateway or reward policy.
`release_authorized` remains **false** in every report.

## Implemented scope

| Area | Observation and failure boundary |
| --- | --- |
| Candidate | Full requested SHA must equal HEAD; clean working tree required. HEAD/cleanliness and authored asset fingerprint must remain stable during collection. JSON/SVG/PNG/WebP bytes and paths are fingerprinted; generated review packets are excluded. |
| Database collection | Explicit environment-variable selection; read-only repeatable-read transaction, 5-second statement timeout and per-adapter savepoints. Connection/query failures produce blocked checks with exception types, without credentials or private bodies. |
| Schema | Exact candidate migration version set compared with the database ledger; missing and unknown versions block. No migration was added. |
| Imported content | Existing immutable Maths course/lesson/question and English question/passage hashes/statuses checked. Candidate course/lesson/passage revisions must also be current for a release freeze. Normal rolling-deployment readiness retains its existing historical-revision allowance. |
| Maths | All 2,052 question revisions/hashes/statuses/bank roles checked, including 76 protected diagnostic items; unexpected current published questions block. Existing review/publication workflow is reused; an all-draft catalogue cannot pass through its draft-skipping behaviour. |
| Diagnostics | Two current published disjoint 38-item forms outside learning/checkpoint pools; exact source plan order, question revision/hash, syllabus/outcome mapping, scoring weight and form metadata/hash must also match. |
| English | Current question exposure pools and protected source form roles checked. Existing human review/publication workflow is reused, and a separate coverage check rejects unsupported/uncovered forms, prompts and rubrics. |
| Protected access | Fifteen raw answer/assessment/provider-feedback/GAT/outbox/payment tables must exist and have no browser-role SELECT permission, including individual column grants. This is a named-table check, not a complete security audit. |
| Completion delivery | Counts pending captures, missing outbox captures for enabled accounts and invalid/mismatched delivered XP receipts. Explicitly does not certify production policy. |
| API | Direct health/readiness probes require unique nonce echoes, current HTTP dates, exact SHA, expected environment, required schema and database-backed current content. Remote HTTPS only, redirects rejected, bounded response size and timeouts. |
| Freshness | Entire collection must fit the configured 1–3,600-second window (default 300); stale, missing, malformed or excessively future observation times block. No evidence-file import shortcut exists. |

The previous `content_sync` implementation unpacked psycopg dict rows as column
names. It now accepts both tuple and dict rows, with a regression test. The Maths
release script already uses dict rows; this fixes that shared verification path
without changing its approval requirements.

Report schema is now `2.0.0`. The source-only mode remains available. Database and
API checks are opt-in, and the CLI rejects output directories inside the checkout.
See [the usage guide](../operations/CROSS_SUBJECT_LAUNCH_READINESS.md) for commands and exit codes.
CI generates source reports and an additional database artifact against disposable
synthetic data. Reports remain blocked when expected work is unfinished.

## Newly measured review gap

English contains 51 lessons, 214 question records, 78 passages, 25 forms, 13 essay
prompts and 1 rubric. The sanctioned review catalogue covers the lessons,
questions, passages and 20 module checkpoint forms. It currently omits:

- **13 essay prompts**;
- **1 essay rubric**;
- **5 assessment forms** outside the module checkpoint type.

`english.database.review_coverage` reports **19 uncovered items** and blocks
English database release evidence. Supporting these item kinds, immutable review
fingerprints and publication invalidation is follow-up work. Do not substitute
checkboxes or fabricated approval rows. Source remains draft throughout Priority 15.

## Verification and provenance

Local logs and generated reports are under `/private/tmp/nextscholar-p15/`;
they are temporary local engineering evidence, not portable GitHub or hosted
release evidence.

- Full API unit suite: **402 passed**, 129 PostgreSQL cases deselected.
- Final full PostgreSQL suite: **129 passed**, 402 unit cases deselected.
- New isolated PostgreSQL readiness suite: **11 passed**. It covers actual
  read-only enforcement, missing optional tables/savepoint recovery, hash/current
  revision/bank-role/pool/column-permission/migration drift, zero approval/lifecycle
  writes, and diagnostic weight drift that passes the 38-item isolation check.
- CLI/API observation tests cover wrong/prefix SHA, environment/nonce/header/schema
  mismatch, stale/future/missing dates, unsafe URLs, secret-safe errors, concurrent
  binary asset changes and authored symlinks. Invalid configuration fails before collection.
- Deployment/workflow regression tests: **19 passed**. Python lint and whitespace
  checks pass. No web code, API contract or question source was changed.

The first combined PostgreSQL attempt had **2 failures and 127 passes**: other
integration modules deliberately change the shared test database, so cloning it
carried fixture publication/drift into the new tests. The new module now builds
its own migrated/imported clean template and clones it per test; the diagnostic
mutation also explicitly targets a current published form. No production check
was weakened or test skipped. The final combined suite passed all 129 cases.

Real CLI runs against the disposable local database/API retain blocked overall
status and `release_authorized: false`, even when exact candidate/API/freshness
observations pass. Imported drafts and matching hashes never become approval.
Final observations bind the clean implementation commit
`fe669fe3c428373dad12fbe536a46f0e03a1cbb6`: all five candidate checks, imported/current
identity checks, complete Maths hashes and protected-access checks pass. Free beta
has 16 grouped blockers (strict exit **1**); paid pilot adds the payment gate for
17 (report-only exit **0**). These are gate counts, not defect or effort counts.
Files are in `committed-free-beta-warm/` and `committed-paid-pilot-warm/` under the
local log directory. Later documentation commits do not turn these observations
into evidence for a new SHA; regenerate for the intended deployment candidate.

Initial concurrent local probes exceeded the unchanged five-second request timeout
while readiness initialized its content catalogue. The adapter correctly reported
`TimeoutError` and blocked API identity. A direct readiness request and subsequent
fresh CLI probes returned ready after initialization. Warm success does not prove
a cold-start latency budget; measure startup/concurrent readiness in the intended
hosting environment before release. No timeout was relaxed to get a pass.

**25 November follow-up:** [startup/readiness profiling](STARTUP_READINESS_PERFORMANCE_2026_11_25.md)
reproduces the cold test-mode timeout and confirms concurrent duplicate source initialization.
A per-catalogue lock removes that duplicate work while retaining all readiness checks and
the five-second timeout. Local preview startup already validated content before traffic.
The comparison is local evidence; the hosted cold-start budget remains unverified.

## What this does not establish

The API reports its configured SHA; this is not independent binary attestation.
The selected database is explicitly supplied by the operator. Its connection is
not cryptographically linked to the separately probed API; target configuration
must still be checked. Migration-ledger equality does not prove every DDL object,
trigger or RLS policy matches. Imported immutable hashes are checked against source,
not recomputed from every normalized database column.

GAT release/content integration, live essay provider/calibration/consent, league
policy/rollover/API/UI, tutor hosted safety/cost behaviour, real payments and
entitlements, web/OAuth acceptance, recovery and operational sign-off retain their
separate blocked/unverified gates. No learner data, real provider or hosted target
was accessed. No human approval or publication record was created by this adapter.

Next proposed independent preparation: **Priority 16**, expanded recovery/rollback
and privacy-safe operator diagnostics. Start it only when William requests it.
