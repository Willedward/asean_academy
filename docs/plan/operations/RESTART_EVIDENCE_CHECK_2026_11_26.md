# Preparation follow-up 6 — automated restart/evidence check

Prepared 26 November for the **28 November 2026** restart, Asia/Singapore. This is an
offline consistency/inventory check, not content review, hosted acceptance or release approval.
It follows privacy checkpoint `519aae0e`. No database, account, provider or deployment is changed.

## Run at restart

From the checkout of the **exact intended candidate**, run:

```sh
python3 scripts/check_restart_evidence.py \
  --output-dir /private/tmp/nextscholar-restart-audit-new
```

The output directory must be new and outside the checkout. It receives private JSON and
Markdown reports (0700 directory, 0600 files). Stdout contains status/counts, not report
payloads, URLs, source content or test credentials. Exit **0** means all configured evidence
checks passed, **1** means actionable blockers were found, and **2** means the audit could
not run safely/validly. The tool never changes timestamps, artifacts, source or approvals.

By default, it checks committed historical browser/startup artifacts. These are expected
to produce current-evidence blockers: the browser run was for `ae250c0c`, and the legacy
startup comparison has no exact post-fix candidate/time binding. A current launch report is
also required but is intentionally not committed. Do not change old dates/SHAs to make
the audit pass. Historical results remain historical evidence.

## Collect current evidence in one private folder

Use an external folder, such as `/private/tmp/restart-candidate-evidence`, containing:

| Relative file | Producer and expectation | Maximum age |
| --- | --- | --- |
| `browser-results.json` | Full existing Playwright suite on a freshly prepared disposable E2E database; JSON reporter includes the checkout SHA/clean state in `config.metadata` | 72 hours |
| `startup-profile.json` | Existing `profile_readiness.py` with a disposable migrated/imported loopback database; includes SHA, dirty flag, real start/finish times and source hashes | 72 hours |
| `launch-readiness/report.json` | Existing `launch_readiness.py` with explicit database/API/environment selections for the intended candidate; requires current candidate/runtime identity and source fingerprint | 5 minutes |

Then audit with:

```sh
python3 scripts/check_restart_evidence.py \
  --evidence-dir /private/tmp/restart-candidate-evidence \
  --output-dir /private/tmp/nextscholar-restart-audit-current
```

An explicitly selected folder must supply **all three** files; missing overrides never
silently fall back to an archive. Collect launch observations last because their freshness
window is short. `--candidate-sha` optionally requires a full 40-character SHA matching HEAD.
The default is HEAD. Dirty or changing checkouts, future/naive/missing times and changed
source fingerprints block current evidence. File modification times and dates in filenames
are never accepted as observation times.

The existing browser setup/recreation instructions are in
[the full browser report](../evidence/BROWSER_REGRESSION_2026_11_26.md). To retain current JSON:

```sh
# E2E_DATABASE_URL must already select a freshly prepared synthetic local database.
PLAYWRIGHT_JSON_OUTPUT_FILE=/private/tmp/restart-candidate-evidence/browser-results.json \
UV_CACHE_DIR=/private/tmp/nextscholar-reconcile-uv-cache \
corepack pnpm --filter @asean-academy/web exec playwright test --reporter=list,json
```

Use [the startup profiler](../evidence/STARTUP_READINESS_PERFORMANCE_2026_11_25.md) for the second file,
and [the launch-readiness CLI](CROSS_SUBJECT_LAUNCH_READINESS.md) for the last report. The
profiler now refuses a candidate/source change during its four worker cases. Its additional
metadata does not change API startup or checks. Playwright metadata adds Git identity only;
it changes no journey, timeout, retry or application setting. A list-only Playwright report
does **not** count as a passing run.

## What is checked

The tracked [registry](../RESTART_EVIDENCE_MANIFEST.json) declares active restart documents,
required committed files and the three producer formats/age policies. Keep it updated when
replacing an active report; it cannot omit all required evidence kinds and still pass.

- Local Markdown files/images, reference links, heading fragments (including duplicate
  headings and inline-code text), explicit HTML anchors and source-file line anchors.
  Fenced/inline code samples are excluded. Root-relative links resolve within the checkout.
- Required artifacts, supported JSON shapes, test success/counts, no skipped/retried browser
  passes, startup case inventory, launch report internal blocker consistency and identity checks.
- Candidate SHA/clean state, runtime/source fingerprints, observation age and ordering,
  and evidence/checkouts changing during collection. Duplicate JSON keys, nonfinite numbers,
  path escapes, symlink evidence and malformed/missing files fail closed.
- Fresh blocked **planning** reports may be consistent evidence: missing human approval
  does not become approval. However, mismatched runtime identity, stale API/database observations
  or source-only reports do not satisfy current launch-observation evidence.

The Markdown reader supports the repository's ordinary inline/reference/image/HTML links,
not every extension of every Markdown renderer. External URLs are counted as **unverified**
and never fetched; this is not an internet link checker. External reachability, deployed
web routes and OAuth behavior retain their own acceptance checks.

## CI behavior and honest status

The Python CI job runs the regression tests and the audit with `--fail-on structural`.
Missing/broken active documents, committed artifacts, links or malformed artifacts fail that
step. Current-candidate/freshness blockers remain in the uploaded private report but do not
make every PR fail simply because its new SHA differs from an archived run.

**Structural CI exit 0 is not a restart-evidence pass.** The report still says `blocked`
and `restart_evidence_ready: false` if any current evidence is missing/stale/mismatched.
The default command uses `--fail-on all` and exits 1 in that situation. Both modes always
report `release_authorized: false`; neither replaces the release owner or existing gates.

This remains a metadata/content-consistency check, not cryptographic attestation that a
report was truthfully produced or a deployed binary matches Git. Do not accept arbitrary
hand-edited JSON or third-party reports as independently trusted execution evidence.

## Verification and current findings

Regression tests use temporary Git repositories and explicitly synthetic receipts; they
exercise good evidence, missing/broken links/artifacts, future/stale/unbound reports, changed
source/candidate, private output and strict-versus-structural exit behavior. Producer metadata
tests and a Playwright list-only smoke check verify compatibility without invoking a provider,
starting databases or claiming a new browser run. Results and actual repository findings
are recorded in the handoff.

Verification: **66 passed** (36 restart-check cases, four profiler guards/metadata cases,
26 existing operation/workflow checks), plus web ESLint and TypeScript checks, Python
lint/format and whitespace checks. Playwright list-only smoke output contains the exact
checkout SHA and dirty-state metadata, with zero executed tests; it is not counted as a run.
No full API/database/browser suite or production build was repeated for these tooling changes.

The real-checkout audit found no structural link/file/format defects. It correctly reports
the old browser candidate/harness, the startup comparison's changed `main.py` fingerprint
and missing candidate/time binding, and the missing current launch report. Uncommitted
work also blocks while developing. Private audit outputs are under
`/private/tmp/nextscholar-restart-check-20261126/`; these are observations, not release approval.

At the 28 November restart: reconcile/fetch Git as already planned, select the candidate,
run this audit, repair structural issues, collect genuinely fresh missing evidence, and rerun
the strict audit. Preserve academic, privacy, live-integration and hosted acceptance blockers
even after the evidence inventory is consistent.
