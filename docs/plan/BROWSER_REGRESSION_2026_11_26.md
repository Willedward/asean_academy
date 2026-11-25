# Preparation follow-up 4 — complete browser regression

Completed locally on **26 November 2026** against candidate
**`ae250c0c3ae412aa81f34375c5ecefcb168f08f6`**, with a clean worktree at the start.
This candidate includes preparation follow-ups 1–3. It follows Priority 17's three selected
browser journeys and reruns the **entire currently configured Playwright suite**.

**Result: 27 passed in 131.845 seconds (2.2 minutes)** on the first run, with **zero failed,
skipped, retried or expected-failure tests**. Playwright reported zero runner errors. No
reproducible failing journey was found, so no product code or test assertions needed changing.
This checkpoint adds the report/evidence and updates the handoff only.

## Candidate and disposable setup

- Fresh loopback PostgreSQL database, all 62 repository migrations through
  `202611250061`, then Maths catalogue, course and English imports.
- `seed_e2e.py` created two synthetic administrators and eight invitation-only learners.
  Its diagnostic publication/learning records exist only in the disposable database.
  Authored source remains unchanged; no actual academic approval was recorded.
- API and web use the existing **test-mode** configuration. API data comes from PostgreSQL,
  not frontend API fixtures. Tutor responses are synthetic; essay feedback is the separate
  fixture workflow. Test sign-in uses the existing signed E2E session fixture.
- Cleared only generated `apps/web/.next-e2e` output before the run. Playwright started fresh
  local API and Next.js development servers; neither port was already occupied.
- Used all eight spec files with **one Chromium worker and zero retries**. Existing timeouts,
  including per-test overrides for longer stateful journeys, and all assertions were retained.
- Local Node 24.21.0, pnpm 12.5.1 and Playwright 1.55.1; installed Chromium package revision
  1193 / browser version 140.0.7339.186. This is a local macOS run, not GitHub/Linux evidence.

The measured run began at **00:50:47 Singapore time on 26 November**. Both application
servers exited after Playwright completed. The test database and temporary PostgreSQL
server were removed/stopped after verification; no hosted state was changed.

## Coverage actually exercised

| Spec | Passed | Exercised behavior |
| --- | ---: | --- |
| `accessibility-navigation` | 1 | Administrator mobile menu resets across the desktop breakpoint |
| `beta-journeys` | 7 | English sign-in destination; invitation/onboarding; learner lesson completion and practice/reporting; synthetic tutor; essay autosave, permanent submission, self-review and fixture feedback; reload persistence; cross-student isolation; database-backed administrator roles, protected Maths preview, report resolution and deletion preview; responsive/keyboard/skip-link navigation |
| `sec3-entry-checkpoint-mastery` | 4 | N1 proficiency, wrong-final checkpoint continuation, failed checkpoint/spaced retry, passed retake and mastery |
| `sec3-entry-diagnostic` | 1 | One cross-year readiness check for a two-course learner |
| `sec3-entry-one-invitation` | 1 | One track invitation opens both Maths courses |
| `sec3-entry-spaced-review` | 2 | Due review, completion/rescheduling, reload and sign-out/sign-in persistence |
| `sec3-entry-support-resume` | 4 | Second-browser practice resume, restored hints/Give up, simulated tutor outage, server-enforced tutor quota with authored help retained |
| `sec3-entry-two-course-track` | 7 | Course registration/invitations, diagnostic start, cross-course navigation, separate progress, reload persistence and Secondary 2 mastery |
| **Total** | **27** | All configured Chromium journeys passed normally |

The responsive cases sample 390/768/1440 widths and verify the assertions already present
in the suite. Passing them is not a full accessibility audit or screen-reader acceptance.
The existing administrator preview case exercises Maths; this run does not add exhaustive
browser coverage for every newly supported English review kind.

## Log observation and triage

Two Next.js server messages said **“The destination stream closed early.”** during the
Secondary 2 invitation-acceptance journey, which navigates and immediately reloads.
Inspection of the installed React server renderer maps this exact message to the destination
`close` callback and `createCancelHandler`, which aborts rendering. That is consistent with
cancelled rendering during navigation/reload; the exact trigger was not independently proved.
The affected test and every later journey passed. No error was suppressed and no application
or dependency patch was made based solely on those messages.

The result establishes the suite's assertions, not a console-clean/network-abort-free run.
If a visible error or failing journey accompanies these messages on a hosted candidate,
capture its request/trace and investigate it as a separate reproducible case.

## Evidence and reproduction

The [sanitised machine-readable result](evidence/BROWSER_REGRESSION_2026_11_26.json) records
the exact candidate, environment, test configuration, every test's status/duration/retry,
harness source hashes, raw-report hash and the server-log observation. It contains no
session tokens, database connection URL, screenshots or learner essay content.

Local raw evidence is under `/private/tmp/nextscholar-browser-regression-20261126/`:
`initial-run.log`, `initial-results.json`, `initial-html/`, migration/import logs and seed
output. These are local artifacts, not a GitHub candidate CI run or hosted release approval.

Use the existing CI preparation sequence with an explicitly selected **fresh local database
whose name contains `e2e`**: migrations, Maths/course/English imports and `seed_e2e.py`, then:

```sh
# E2E_DATABASE_URL must already point to the authorised disposable database.
UV_CACHE_DIR=/private/tmp/nextscholar-reconcile-uv-cache \
NEXT_TELEMETRY_DISABLED=1 \
corepack pnpm --filter @asean-academy/web exec playwright test
```

The run used additional list/JSON/HTML reporters to retain evidence; no spec was filtered.
Do not rerun stateful serial journeys on the mutated database. Recreate/import/seed it
before repeating the complete suite. Never seed these identities into a hosted/live database.

No web/API unit suites or production build were repeated for this documentation-only
checkpoint. The requested full browser suite passed without application, schema, source,
assertion or timeout changes.

## Remaining release acceptance

The configured suite currently has **one browser project, Chromium**. Firefox/WebKit,
production-build browser behavior, hosted Google OAuth/invitations, real devices/screen
readers, adverse hosted-network behavior and operational acceptance remain unverified here.
GAT, leagues and payments still lack the connected browser scope described in the roadmap;
fixture essay feedback does not prove live automated marking or provider calibration.

Continue the [post-finals human checklist](HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md) and
the exact-candidate hosted checks from 28 November. Academic/editorial review, source
publication, privacy/consent, live provider/payment decisions, startup/load acceptance and
the release owner's go/no-go remain independent gates. `release_authorized` stays false.
