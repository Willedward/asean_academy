# Priority 16 — recovery, rollback and operator diagnostics

Implemented locally on 19 November 2026 after Priority 15 (`ef174cae`). This
prepares recovery tooling and synthetic regression evidence. It does not restore
a hosted database, choose production retention/RPO/RTO, change source approvals,
activate providers or authorise a release.

## Recovery coverage

The previous drill compared a fixed 33-table list. It now discovers all
non-system ordinary/partitioned tables and materialized views, so English,
GAT, essay/worker/allowance/consent/release evidence, XP/leagues/completion outbox,
synthetic payments, deletion records and future application tables participate.
The original core tables remain a minimum-presence guard. This verifies the
source inventory, not that an already-damaged source contains every table the
candidate should have; run the schema/content/readiness checks separately.

Source rows and `pg_dump` share an exported read-only repeatable-read snapshot.
Each table's sorted JSON rows are streamed through SHA-256 with length prefixes;
the old whole-table `string_agg` is removed. UTC/date/float rendering is fixed.
The restore must have the same table inventory, row counts and hashes. Digests
and bodies are never printed. Successful output contains aggregate row counts,
snapshot time and elapsed local drill time, with `release_authorized: false`.

The dump retains ACLs. Restored table/column grants, table RLS flags/policies and
sequence values/called state must match. Ownership is excluded with `--no-owner`;
global roles and their membership must be provisioned and checked separately.
ACL comparisons use role names rather than database-local object IDs. This is
not a complete DDL/function/extension/security attestation.

Safety boundaries:

- Source/target identities must differ and explicitly specify host, port, database and
  user. The restore target must be newly created and empty. Existing relations,
  routines, extra schemas and standalone enum/domain types are rejected; the
  script never drops or cleans a target.
- Foreign tables are rejected because their remote data needs a separate recovery
  contract. Object-storage bytes, external lesson videos, OAuth configuration,
  provider/payment systems, deployment settings, encryption keys and secrets are
  outside this PostgreSQL drill. Metadata about a file is not recovery of its bytes.
- Quiesce writers and workers for sequence/external-system consistency. PostgreSQL
  sequences are not MVCC data. A sequence mismatch fails; it is not silently ignored.
  A test separately proves row snapshot consistency when an ordinary source row
  changes after export; this does not remove the quiescing requirement for operations.
- Statements are bounded to 60 seconds and database tools to 600 seconds. Large
  hosted data may require a deliberately sized recovery mechanism; these are not
  production RTO claims. Use matching supported PostgreSQL dump/restore binaries.
- Dump files live in a private temporary directory with mode 600, are removed on
  completion/failure, and are never uploaded to CI artifacts. Tool stderr and
  database error details are suppressed; failures expose only safe error classes.
- Database-tool environments clear inherited `PG*` connection settings before
  applying the explicit target. Unsupported connection options fail instead of
  being silently dropped. Include connection/TLS options in the selected URL;
  do not rely on inherited `PG*` values. Prefer a direct/session connection suitable for
  snapshot export, not a transaction-pooler endpoint.

## Commands

Configure `SOURCE_DATABASE_URL` and `RESTORE_DATABASE_URL` securely in the process
environment; never commit their values. Create the disposable target separately.
Use explicit PostgreSQL URLs with host, port, database and user.

```sh
uv run --project services/learning_api --locked python scripts/backup_restore_drill.py
```

Exit 0 means the named restore comparisons passed; exit 1 means blocked. A failed
restore may leave a partially restored disposable target. Inspect only through
private operator channels, then discard and recreate it. Do not rerun over it or
add `--clean` to bypass the empty-target guard.

For read-only operator counts, explicitly select an environment variable:

```sh
uv run --project services/learning_api --locked python services/learning_api/scripts/recovery_status.py \
  --database-env RECOVERY_DATABASE_URL
```

The CLI does not load `.env`, infer a production target or execute recovery.
It uses a read-only repeatable-read transaction, five-second statements and
savepoints so one missing table does not hide other sections. Output contains:

| Section | Counts / observations |
| --- | --- |
| Schema | Missing/unknown candidate migration versions, applied count, current API minimum |
| Essay queue | Queued/processing/terminal-failed attempts and expired leases, including the legacy expiry rule |
| Completion delivery | Pending/retried receipts and invalid delivered XP references |
| Delivery configuration | Number of explicitly enabled accounts |
| GAT | In-progress/submitted sessions and expired unsubmitted sessions |
| Synthetic payments | Pending/paid orders, missing paid grants and refund/dispute revocations |
| Privacy evidence | Recorded deletion count |

No learner identifiers, names, email addresses, essays, answers, provider output,
payment references, per-user hashes or raw errors are returned. Aggregate counts
are still private operations data; do not expose the CLI as a public endpoint.
Exit 0 is `observed`, exit 1 is `needs_attention`/`blocked`, and exit 2 is invalid
configuration or collection failure. `observed` does not mean queues are empty or
release is approved. Queued and processing jobs can be normal activity; expired
leases, pending delivery and integrity gaps need operator attention. No worker,
retry, refund, deletion or release is performed automatically.

## Application rollback procedure

Distinguish application regression from actual data loss before choosing a path.
An application rollback leaves compatible additive migrations and persisted
records in place. Restoring an earlier database snapshot can lose later writes
and diverge from external charges, feedback calls and consent/deletion events.

1. Name the incident owner and stop promotion. Record the failing and known-good
   API/web/worker SHAs, schema/content revisions, provider/model/policy versions
   and a safe incident identifier. Use counts and request IDs, not learner bodies.
2. Stop scheduling foundation workers and new provider/payment operations through
   their actual host/ingress controls. The current fake workers are bounded manual
   CLIs, not installed daemons, and fake payments have no production checkout route.
   Do not invent a global maintenance or production gateway switch that does not exist.
3. If needed, disable the existing tutor with `ASEAN_ACADEMY_TUTOR_ENABLED=false`
   through the normal deployment configuration. An already-issued external call
   cannot be undone by changing a flag. Preserve its reservation/evidence.
4. Preserve completion outbox rows, XP receipts, queue attempts/leases, usage
   reservations, consent/release events, payment receipts and deletion evidence.
   Do not reset activation times, truncate queues, delete idempotency keys or
   rewrite terminal receipts. Pausing delivery must preserve pending work.
5. Check the proposed previous application against the current expanded schema
   and pinned content. Keep migration 59's protected-data restrictions. Check the
   matching API/web contract; older applications may omit capture hooks or worker
   semantics. If compatibility is unproven, keep traffic held and fix forward.
6. Redeploy only the approved known-good application/worker combination. Do not
   reverse migrations 55–60 to make older code start. Verify exact SHA/environment,
   health/readiness, ownership, resume, one idempotent synthetic submission and
   protected-data permissions on the actual target.
7. Compare aggregate queues/usage before and after. Resume one bounded worker lane
   at a time only after its current source/policy/release prerequisites pass. Run
   completion reconciliation to capture eligible work missed while hooks were
   unavailable, preserving activation boundaries; replay must award XP once.
8. Record evidence and the release owner's go/no-go before lifting traffic holds.

The automated fixture checks delivery pause/resume and replay after restore.
It does **not** exercise a hosted deployment rollback or certify arbitrary older
SHAs. The actual prior API/web/worker rollback rehearsal remains a post-finals
human/operator acceptance task.

## Data-loss recovery and restart order

1. Hold writes/worker scheduling and select a recoverable backup/PITR point with
   an explicit maximum acceptable loss. Preserve surviving audit/provider/payment
   records; do not erase evidence of charges or deletion requests after the point.
2. Restore into a separate isolated target with no learner traffic or live worker
   network access. Re-provision global roles/secrets privately; never restore into
   the serving database with this script.
3. Run data/sequence/ACL/RLS comparisons, candidate schema/import/review checks and
   aggregate diagnostics. Reconcile security restrictions, consent/deletion events
   and newer privacy requests that a historical restore might resurrect.
4. Verify resumable practice/GAT responses, pinned revisions, submission/self-review
   and allowance evidence. Fake feedback must remain excluded from live reports.
5. Fence old worker leases before restart. Expired fake-provider work is terminally
   failed and its reservation released once; it is never blindly recalled. A new
   feedback attempt needs the existing explicit reservation/retry flow. Live calls
   additionally need actual-provider reconciliation before retry or refund decisions.
6. Resume bounded XP delivery only after verifying current canonical completions,
   policy and activation boundaries. Replay/reconciliation must not duplicate XP.
   Retain opt-out and pseudonym settings; do not recreate memberships from names.
7. Reconcile real payments against the provider's authoritative records before
   enabling entitlements. A historical backup or fake paid receipt cannot prove
   real settlement, refund/dispute state or current access. Keep this lane held
   while merchant/provider integration is absent.
8. Complete two-account sign-in/ownership/resume and worker/replay checks, then
   have the release owner approve promotion. Record measured RPO/RTO and gaps.

## Verification record

Local logs: `/private/tmp/nextscholar-p16/` (temporary engineering evidence).
The targeted suite has **20 passing checks**: seven real PostgreSQL recovery cases,
six diagnostic CLI cases and seven backup-safety unit cases. It exercises populated
English/essay/GAT/XP/leagues/fake payments; automatic future-table coverage and
sequence continuation; protected browser permissions; GAT submit replay; preserved
refund access; fake feedback isolation; stranded-lease recovery; delivery pause,
restart and idempotency; source writes after snapshot export; nonempty target
rejection; data/ACL/sequence corruption; and sanitized partial diagnostic failures.

The full PostgreSQL CI suite discovers the new recovery tests; the Python job
also runs backup CLI safety tests. The existing CI restore step automatically
uses the expanded drill. Backups and private payloads are not uploaded.
Final combined results: **408 API unit tests**, **136 PostgreSQL tests** and
**26 backup/deployment/workflow unit checks** passed. The final focused recovery
suite passed all **20 cases** after the last restore guards and restart assertions,
including restored capture hooks and exact-byte synthetic payment replay after refund. Python lint,
format and whitespace checks pass. No web implementation changed, so no new web
build/browser acceptance is claimed.

The direct CLI restored and verified **133 tables** in the populated synthetic
full-suite database in approximately **1.9 seconds** locally. Its payment tables
were empty; the separate populated foundation fixture supplies payment/worker/
outbox replay coverage. This small local elapsed time is not a hosted RTO forecast.
Both real aggregate-diagnostic CLI runs returned `observed` with matching source/
restored checks and no recovery actions. No hosted or live-provider run is included.

No source content, human approval, schema migration, production policy or hosted
state changes in this priority. Next proposed preparation is Priority 17
(keyboard/accessibility, responsive navigation, links and recovery), when requested.
After the remaining authorised milestones, produce William's consolidated human
checklist for work from 28 November onward, as requested in the handoff.
