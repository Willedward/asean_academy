# Preparation follow-up 5 — review and reporting access/privacy

Date: **26 November 2026**, Asia/Singapore. Baseline: `a9d6ed8d`.
This audits [English review coverage](ENGLISH_REVIEW_COVERAGE_2026_11_25.md) and
[read-only cost extraction](../billing/AI_USAGE_COST_EXTRACTION_2026_11_25.md). It tests outsider and
staff access, private-data omission and adversarial spreadsheet exports using synthetic
accounts/data only. No source publication, actual approval, finance capability, provider,
payment route, deployment or migration is introduced.

## Findings and fixes

| Finding | Change and evidence |
| --- | --- |
| The Next.js API proxy already returns private/no-store responses, but the direct content-review API did not explicitly do so. | Every direct `/api/v1/admin/content` response now has `Cache-Control: private, no-store`, including handled authentication/not-found errors and generic server errors. Source, checker and reviewer data must not depend on the proxy alone for this cache instruction. Other API paths retain their existing behavior. |
| CSV already escaped the usual ASCII formula prefixes, but missed control-leading text and full-width formula prefixes. | Quote every CSV cell and prefix risky text with an apostrophe, including leading tab/CR/LF, NUL and full-width `＝＋－＠`, as well as whitespace-prefixed ASCII formula starts. Delimiters, quotes and multiline text remain inside one field. Canonical JSON, fact IDs/digests, amounts and source strings remain unchanged. |

The new serialization/header tests failed on the baseline, then all passed after these
changes. The baseline's **40 failing assertions** describe the two gaps above, including
quote-all expectations; they are not 40 separate vulnerabilities. The three delimiter/quote
containment cases already passed before the fix. No role-escalation or outsider source leak
was found in the database-backed matrix.

The CSV threat cases follow primary [OWASP CSV injection guidance](https://github.com/OWASP/www-community/blob/master/pages/attacks/CSV_Injection.md?plain=1)
and its [ASVS 5.0 export requirement](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/OWASP_Application_Security_Verification_Standard_5.0.0_en.pdf).
CSV handling varies between spreadsheet applications and save/reopen cycles; these are
serialization defenses, not a universal spreadsheet-safety claim. Use the untouched JSON
for programmatic ingestion. Treat edited/re-exported CSV as untrusted input again.
No formula was executed and no spreadsheet application or external URL was opened by tests.

## Tested permissions

All three new kinds are covered: `english_assessment_form`, `english_essay_prompt` and
`english_essay_rubric`.

| Actor | Expected and observed boundary |
| --- | --- |
| Anonymous or invalid token | 401 for queue, corrections, both preview types, bulk preview, single/bulk review and lifecycle requests |
| Student whose token claims academic-admin status | 403 on every protected route; the actual database profile overrides the token claim |
| Authenticated identity without a profile | 403; knowing content keys or exact review target hashes grants no access |
| Content administrator | May inspect protected source/dependencies and record editorial corrections; English academic review and publication requests return 403, for single and bulk actions where applicable |
| Academic administrator whose token claims student status | Actual database role permits protected review and English/editorial correction records; publication still returns 409 without the required approvals |
| Staff member demoted in the database | The same otherwise-valid token immediately gets 403 on the next read/write request; no extra review rows appear |
| Database `anon`/`authenticated` roles, including forged staff claims | No direct review/lifecycle table grants; SQL reads fail. The cost CLI also refuses a learner-filtered database snapshot and creates no report directory. |
| Privileged local reporting operator | Can read the declared nonproduction scope into private files. Application staff roles do not create a new finance/report-download permission. |

These HTTP tests use a deterministic token verifier to isolate authorization. They use the
actual PostgreSQL profile lookup, repositories, routers and writes, not an overridden staff
dependency. They do not establish hosted Supabase/OAuth verification. Rate limiting is
disabled inside the permission matrix only; production settings are unchanged.

New write tests record **corrections only**, never approvals or publication requests.
Before staff acts, denied calls leave both workflow tables empty. Revoked actors add no
rows. New tests finish with zero `approved` rows and zero lifecycle requests. Existing
positive-flow regressions may use their established synthetic approvals in disposable DBs;
these do not approve authored content.

## Private-data boundaries

- Protected reviewer previews include dependencies/provenance only for authorized staff.
  A private source canary is present there and absent from student-view previews. The latter
  remain staff-only simulations and omit protected question mappings, answers/checkers,
  rationale, dependency payloads, provenance and private source references.
- Outsider denial responses contain no private canary data. Generic review server failures
  keep private exception text out of the HTTP body and have a no-store instruction.
- Cost extraction omits contacts, essay/conversation bodies, raw provider payloads,
  authorization data and request IDs. Real persisted message/event/contact canaries are
  absent from both JSON and CSV. Internal learner/activity IDs are intentionally retained
  **inside the private artifacts**; this is not anonymous/public data.
- The actual database-to-export path preserves a full-width formula prefix in JSON and
  neutralises it in CSV. Pure adversarial cases cover each untrusted provider/model/policy
  column, control characters, whitespace, separators, embedded quotes and multiline text.
- Existing private-file tests assert 0700 directories, 0600 files, overwrite refusal and
  secret-safe CLI errors. Actual CLI subprocesses run as denied browser database roles and
  produce only a safe blocked result, without learner IDs or private data in stdout/stderr.
- Reporting remains a loopback, nonproduction, read-only CLI; no new HTTP report endpoint,
  finance dashboard, browser grant or role assignment is added. Keep its private artifacts
  outside public web storage/Git and do not turn operational valuations into supplier bills.

## Verification

Local logs are under `/private/tmp/nextscholar-review-report-privacy-20261126/`.
Regression cases are in [the unit/CSV boundary suite](../../../services/learning_api/tests/test_review_reporting_privacy.py)
and [the PostgreSQL access/privacy matrix](../../../services/learning_api/tests/test_review_reporting_security_postgres.py).

- New adversarial unit cases plus existing cost-report tests: **58 passed**.
- New database-backed authorization/privacy cases: **5 passed**.
- Existing Next.js proxy cache-boundary regression: **3 passed**.
- Operations/workflow regression: **26 passed**.
- Python lint/format and whitespace checks pass.
- Full API unit suite: **484 passed, 152 PostgreSQL cases deselected**, in 402.23 s.
- Full PostgreSQL suite: **152 passed, 484 unit cases deselected**, in 352.16 s.

All required local checks passed. Early database attempts caught
synthetic fixture email normalization/uniqueness violations; fixture emails were corrected,
without relaxing application constraints. Web source/contracts and authored content are
unchanged. The full browser result from follow-up 4 remains evidence for `ae250c0c`, not a
new browser run for this later backend privacy change.

Disposable fixture databases, their synthetic records and the parent regression database
were removed after verification, and the temporary PostgreSQL server was stopped. No GitHub
CI, hosted configuration or live account was changed.

## Remaining boundaries after finals

These tests do not approve financial definitions, assign live finance permissions, establish
cross-environment privacy, prove every spreadsheet application's import/round-trip behavior,
or replace a comprehensive security assessment. Hosted authentication, exact-candidate
acceptance, privacy/consent/retention decisions, production finance authorization and future
report publishing/download controls remain in the roadmap and human checklist. No authored
source status was changed; `release_authorized` remains false.
