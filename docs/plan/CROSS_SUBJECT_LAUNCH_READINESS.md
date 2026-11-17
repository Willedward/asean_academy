# Cross-subject launch readiness reporting

Priority 5 supplies a read-only planning report for the mandatory Maths, English,
GAT, automated essay marking, leagues and tutor scope. It also lists hosted and
operational requirements; `paid_pilot` adds payments and entitlements. It changes
no content status, approvals, database records or deployment settings.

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
checkout so they do not themselves make the next candidate dirty. No credentials,
network connection or PostgreSQL are required. CI generates and uploads both stages
as the `launch-readiness` artifact. The explicit `full` route is an inventory
scenario, not a founder decision; use `core` or `sprint` for other scenarios.

Without `--report-only`, any blocked or unverified check returns exit code 1.
`--report-only` returns 0 after generation even when blocked, so normal CI can
report unfinished work. Neither exit mode is permission to deploy. Tool crashes
still fail CI. Existing authoring validators, tests and Maths release checks remain.

## What the results establish

| Result | Meaning |
| --- | --- |
| `pass` | Only the named automatic source check passed |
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
of authored `backend_resources` JSON/SVG paths and bytes, excluding generated
reviewer packets. It includes uncommitted content edits in that fingerprint but
does not fingerprint dirty application code. A dirty report is exploratory, never
an exact release candidate. Do not modify content concurrently with generation.
Output contains counts, statuses and issue codes, not prompts, answers, essays,
credentials, database identities or learner records.

## Limits and next adapters

The report deliberately has no generic `--approve`, confirmation checkbox or
untrusted evidence-file shortcut. `release_authorized` is always false. It cannot
be used as the deployment gate and will remain blocked while adapters are missing.
Existing runtime code or a passing unit test does not prove hosted acceptance.

1. Retain `beta_release_gate.py` for Maths database hashes, human decisions,
   protected forms and operator evidence on the actual release candidate.
2. Add an English adapter for selected-route exposure, imported identities,
   academic/editorial publication decisions and assessment isolation.
3. Add GAT evidence once its blueprint, content and runtime contracts exist.
4. Connect essay calibration/release/consent evidence to the exact provider,
   model, prompt, rubric and candidate; verify the real provider journey.
5. Connect league/XP and payment/entitlement evidence to their implemented
   contracts, including retry, rollover and refund/revocation behaviour.
6. Add hosted, safety, restore and operational evidence with exact candidate
   identities and freshness checks. Human release ownership remains necessary.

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
