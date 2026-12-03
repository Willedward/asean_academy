# Preparation follow-up 2 — read-only AI usage and cost extraction

Implemented locally on **25 November 2026**, separately authorised during the finals pause.
This is a nonproduction preparation slice of B4 in the
[billing/finance plan](BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md), after
[English review coverage](../evidence/ENGLISH_REVIEW_COVERAGE_2026_11_25.md). It creates no financial
database records and activates no provider, payment route or learner access.

26 November: [follow-up 5](../evidence/REVIEW_REPORT_PRIVACY_2026_11_26.md) expands CSV defenses for
control/full-width prefixes and tests persisted private-data omission and denied CLI roles.
All CSV cells are now quoted; canonical JSON/fact identity and valuations are unchanged.

**26 November extension:** [follow-up 7](AI_CALL_RECEIPTS_2026_11_26.md) adds durable dispatch
and append-only observation records, captures tutor HTTP retries and failed essay usage, and
upgrades the export to `ai-execution-valuation-v2`. Instrumented per-call facts replace reservation
proxies; unknown costs remain null. The sections below describe the original v1 baseline; use the
follow-up 7 contract for current fields, period attribution, schema floor and remaining limitations.

## Delivered contract

`services/learning_api/scripts/ai_cost_report.py` exports a private `report.json` and
formula-safe `facts.csv` from an explicitly selected **loopback disposable PostgreSQL
database**. `--test-mode`, source namespace, nonproduction environment and month are required.
Only `test`, `development` and `staging` labels are accepted; remote and production targets
are refused. The label is operator-supplied, not independent proof of a database's origin:
use synthetic disposable data, never a local copy of customer data for CI or public artifacts.

The adapter uses a **repeatable-read, read-only transaction**, a 30-second statement timeout
and explicit source columns. A missing table, SQL/permission error or learner-filtered RLS
view fails the run rather than silently returning zero academy spending. There is no API,
dashboard, migration, background job, provider invocation or write to learning request paths.
CI runs the CLI against its synthetic integration database, without uploading private exports.

## Source precedence and deduplication

| Record | Treatment |
| --- | --- |
| Reconciled `tutor_usage_reservations` | One execution valuation per reservation; actual input/output tokens preserved with a warning that failed-call conservative estimates cannot be distinguished reliably |
| Committed `english_essay_feedback_reservations` | One execution valuation per reservation; provider/model/policy from the reservation; token counts remain null because they are not persisted |
| Tutor/essay terminal usage events | Corroborating event IDs and amount checks, never additional costs; duplicate/conflicting/missing evidence is flagged |
| Tutor route decisions | Executed provider/model, routing mode and policy attribution; recommendations/projected costs are excluded. A `shadow` recommendation mode does not remove its actual execution valuation. |
| Essay provider attempts | Attempt identity and successful-state corroboration, never another cost |
| Messages, feedback content, daily/monthly aggregates | Not queried or added to costs. Source essay text, answers, prompts, parent contacts, credentials and raw provider payloads are excluded. |
| Reserved/released records | Open reserved budget is reported separately; released amounts are not expenses. Released calls carry an unknown-charge exception rather than an invented zero supplier charge. |

Stable fact identity includes contract version, source namespace, environment, feature and
reservation UUID. Repeated snapshots preserve fact IDs; duplicate records do not multiply
amounts; conflicting duplicates fail. Separate reservations remain distinct even if their
learner/session/request is shared. Use one stable namespace per source database; preserve it
across reruns and use a different namespace for independent sources. These are **local
reservation proxies**, not verified per-call supplier identifiers.

All valuations retain **integer micro-SGD** (1 SGD = 1,000,000 micro-SGD). They are not IDR
invoices or cash paid. Groups separate feature/provider/model and known synthetic providers
(`synthetic`, `development-fake`); other providers are labelled `unverified`, not live/billed.
The report has no mixed-currency total, FX conversion, plan margin or tax calculation.

## Period, replay and private artifacts

The reporting timezone defaults to **Asia/Jakarta** as a testable convention, awaiting the
business/accountant decision. Monthly windows are half-open UTC instants derived from the
named local timezone. Facts use reservation **completion time**, not reservation creation,
the UTC budget month, invoice date or an invented provider charge time. An old reservation
completed later belongs to the later completion period. Open budget means currently open
records created before the report end; it is **not a reconstructed historical month-end balance**.

This is full-period extraction, not a persisted incremental cursor/ingester. Rerun the same
period to pick up later evidence; the deterministic digest covers facts, exceptions, grouping,
scope and limitations, excluding observation time. A changed digest is a changed observation,
not an automatically reopened/finalised financial month. No ingestion watermark or close is
written. Reports remain `supplier_billing_complete: false` and `release_authorized: false`.

Choose a new output directory on every run: existing artifacts are never overwritten.
Directory/file permissions are 0700/0600. CSV neutralises formula prefixes in text cells.
Exports contain private internal learner/activity IDs for later attribution, so keep them
outside Git/shared public storage. Stdout gives only counts/digest; errors give type, not
driver detail, database URLs or source content. No new finance-view permissions are granted.

```sh
# COST_TEST_DATABASE_URL must already point to an authorised, fully migrated,
# synthetic loopback test database. Never put credentials in a committed command.
UV_CACHE_DIR=/private/tmp/nextscholar-reconcile-uv-cache \
uv run --project services/learning_api --locked python services/learning_api/scripts/ai_cost_report.py \
  --test-mode --database-env COST_TEST_DATABASE_URL \
  --source-namespace local-synthetic-fixture-v1 --environment test \
  --month 2026-11 --timezone Asia/Jakarta \
  --output-dir /private/tmp/nextscholar-cost-snapshot-001
```

An exit code of 0 means extraction completed, including any explicit exceptions. It does
not mean complete financial evidence. A failed extraction returns 2 and a safe error type.
Argument errors also return 2. Never treat an empty report as proof of no supplier charges.

## Acceptance evidence

Tests cover known totals, duplicate evidence, distinct retries, zero synthetic costs,
missing provider/token/event evidence, invalid amounts, calendar boundaries, replay and
source/environment identity; private-file modes, overwrite refusal, CSV formula neutralisation
and secret-safe errors; real PostgreSQL tutor success/charged failure/release/open states,
fake essay success/timeout, route/message/event overlap, actual CLI export, RLS filtering
rejection, enforced read-only SQL and missing-schema failure. **57 targeted unit/regression
tests**, including the 15 new pure/CLI cases, **three real PostgreSQL integration cases** and
**26 operations/workflow checks** passed. Python lint/format and whitespace checks passed.
The final combined cost-specific run was **18 passed**. No web/learner behavior changed;
web builds and the full API/database suites were not rerun for this isolated CLI addition.

## Remaining B4 work after 28 November

1. Persist verified supplier call/request identity, usage/pricing snapshots and charged
   failure/unknown receipts, including essay failures. Current essay failure handling releases
   the allowance without preserving an execution charge; the extractor exposes this gap and
   cannot reconstruct that missing evidence. Tutor failed-generation estimates also need an
   explicit valuation-quality field. Do not fix these by guessing from reservations.
2. Account for separately charged retries, true additional shadow calls and evaluation-lab
   costs with durable call identities. The current routing `shadow` mode is a recommendation
   feature, not proof that an additional provider call occurred.
3. Select production source authorization and finance capabilities, deployed environment
   identity, privacy/retention/deletion policy and reliable ingestion/backfill watermarks.
   Production/remote extraction stays disabled in this preparation tool.
4. Add invoice/credit reconciliation, expense/cash/FX evidence and approved variance allocation;
   link historical entitlements/plan versions at activity time. Add accountable close/reopen
   and report versioning. Do not add an invoice as a second copy of its usage estimate.
5. Validate actual production provider data, invoice totals, completeness and operator recovery
   with the owner/accountant before financial reporting or pricing decisions.

This reduces B4's extraction/contract groundwork; it does not complete B4 or change the
92–166-hour combined billing estimate without the post-finals reforecast. General execution
remains paused except for explicitly authorised preparation tasks.
