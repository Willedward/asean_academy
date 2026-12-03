# Cross-subject launch readiness reporting

Priority 5 supplies a read-only planning report for the mandatory Maths, English,
GAT, automated essay marking, leagues and tutor scope. It also lists hosted and
operational requirements; `paid_pilot` adds payments and entitlements. It changes
no content status, approvals, database records or deployment settings.
Priority 15 adds direct database and live API observations; see the
[implementation evidence and remaining gaps](../evidence/AUTHORITATIVE_LAUNCH_READINESS_2026_11_18.md).

## Run locally

From the repository root:

```sh
uv run --project services/learning_api --locked python services/learning_api/scripts/launch_readiness.py \
  --stage free_beta --english-route full --report-only \
  --output-dir /private/tmp/nextscholar-launch-readiness/free_beta
uv run --project services/learning_api --locked python services/learning_api/scripts/launch_readiness.py \
  --stage paid_pilot --english-route full --report-only \
  --output-dir /private/tmp/nextscholar-launch-readiness/paid_pilot
```

Each run writes `report.json` and `report.md`. Keep generated reports outside the
checkout; the CLI rejects an output directory inside it. The default source-only mode
requires no credentials, network connection or PostgreSQL. CI generates and uploads both stages
as the `launch-readiness` artifact. The explicit `full` route is an inventory
scenario, not a founder decision; use `core` or `sprint` for other scenarios.

Without `--report-only`, any blocked or unverified check returns exit code 1.
`--report-only` returns 0 after generation even when blocked, so normal CI can
report unfinished work. Neither exit mode is permission to deploy. Tool crashes
still fail CI. Existing authoring validators, tests and Maths release checks remain.

For explicit database/API observations, configure `READINESS_DATABASE_URL` in the
process environment with the intended target's connection string, then run:

```sh
uv run --project services/learning_api --locked python services/learning_api/scripts/launch_readiness.py \
  --stage free_beta --english-route full --candidate-sha "$(git rev-parse HEAD)" \
  --database-env READINESS_DATABASE_URL \
  --api-base-url https://your-staging-api.example --expected-environment preview \
  --max-evidence-age-seconds 300 --report-only \
  --output-dir /private/tmp/nextscholar-launch-readiness/observed
```

Replace the example origin with the intended API. Omit both API flags for a
database-only run; API identity then remains unverified. Database access is opt-in:
the CLI does not load `.env` files or select a production target automatically.
Use a suitably restricted database credential. The adapter also enforces a
read-only, repeatable-read transaction with bounded statements and savepoints.
CI's additional `launch-readiness-database` artifact observes **synthetic CI data**,
not a hosted environment. It does not certify a deployment.

## What the results establish

| Result | Meaning |
| --- | --- |
| `pass` | Only the named automated source, database or API observation passed |
| `blocked` | A checked condition failed, content is unpublished, or inspection failed |
| `unverified` | Required evidence has no authoritative adapter in this report; blocks release |

Maths reuses the existing six source checks without reducing their requirements.
It also validates all question banks, including diagnostics, with strict geometry,
reports warning counts/codes and checks publication across every question.
English runs foundation validation and inventories lessons, question records and
scored parts, passages, forms, prompts and rubrics. Route completeness checks
authored lesson presence; it does not establish pedagogical quality or approval.
English publication conservatively covers the full catalogue, even when viewing a
shorter route. A restricted release needs its own tested exposure contract first.

The report records HEAD, working-tree cleanliness and a deterministic fingerprint
of authored `backend_resources` JSON/SVG/PNG/WebP paths and bytes, excluding generated
reviewer packets. It includes uncommitted content edits in that fingerprint but
does not fingerprint dirty application code. A dirty report is exploratory, never
an exact release candidate. Source bytes and Git HEAD/cleanliness are checked again
at the end; changes during collection block the snapshot. Authored file symlinks
are rejected. Candidate SHA matching requires the complete 40-character SHA.
Output contains counts, statuses and issue codes, not prompts, answers, essays,
credentials, database identities or learner records.

Optional database observations compare the migration version ledger, imported
Maths course/lesson/question and English question/passage identities, current
revisions, every Maths question hash/bank role, existing academic/editorial and
publication decisions, protected diagnostics and browser SELECT privileges.
The exact diagnostic plan check covers order, question revisions/hashes, outcome
mapping, weights and form metadata; a valid 38-item count alone is insufficient.
English also checks protected exposure pools and sanctioned review coverage.
League delivery observations count pending/missing captures and invalid receipts;
they do not verify production policy, weekly rollover or learner UI.

API probes use fresh nonce echoes, response dates, exact SHA/environment/schema
identity and current database-backed readiness. Remote origins require HTTPS;
HTTP is allowed only on loopback. Redirects, embedded credentials, missing or stale
proof and mismatches fail closed. The default observation window is 300 seconds
(configurable from 1 to 3,600), with at most 30 seconds of clock skew into the future.
Regenerate after candidate/content/environment changes or expiry. An old JSON report
cannot be submitted as fresh evidence.

## Limits and next adapters

The report deliberately has no generic `--approve`, confirmation checkbox or
untrusted evidence-file shortcut. `release_authorized` is always false. It cannot
be used as the deployment gate and will remain blocked while adapters are missing.
Existing runtime code or a passing unit test does not prove hosted acceptance.

1. Retain `beta_release_gate.py` and the existing release workflow. Priority 15
   reuses their checks; operator evidence and actual hosted acceptance remain required.
2. The [25 November review-coverage change](../evidence/ENGLISH_REVIEW_COVERAGE_2026_11_25.md)
   supports the previously omitted **13 essay prompts, 1 rubric and 5 non-checkpoint
   assessment forms**. Coverage is now complete; actual English/editorial decisions and
   publication still block release. Apply migration 61 for the matching API/web. A shorter
   route is not an exposure contract.
3. Add GAT evidence once its blueprint, content and runtime contracts exist.
4. Connect essay calibration/release/consent evidence to the exact provider,
   model, prompt, rubric and candidate; verify the real provider journey.
5. Connect league/XP and payment/entitlement evidence to their implemented
   contracts, including retry, rollover and refund/revocation behaviour.
6. Add web/OAuth, safety, restore and operational evidence. The API's reported SHA
   is not an artifact attestation, and separate DB/API observations do not prove
   that the supplied URL is the API's own database. Operators must verify target
   configuration. Migration ledger equality is not a complete DDL/trigger audit.
   Human release ownership remains necessary.

These gaps are explicitly labelled **unverified**, not inferred feature absence.
Replace each pending adapter only with tested authoritative checks; do not simply
flip a constant after implementation. Keep publication separate from review
readiness, and preserve fail-closed behaviour when any required evidence is missing,
stale, malformed or belongs to another candidate.

## Local verification — 16 November 2026

The new reporting tests plus the existing Maths release tests pass (13 tests).
Coverage includes current inventory, unpublished content, unavailable evidence,
paid-only requirements, missing/broken source, safe error output, content fingerprints,
scope validation and CLI exit behaviour. Ruff lint/format, CI YAML parsing and
`git diff --check` pass. Both real CLI scenarios generated reports: free beta has
12 blocking/unverified checks, paid pilot 13; the paid command without
`--report-only` correctly exits 1. These are grouped checks, not defect counts or
effort estimates. GitHub Actions itself has not run these uncommitted changes.
