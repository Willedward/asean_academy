# Backend extensions for the Living Islands port

Drafted 2 December 2026, Asia/Singapore. Companion to the
[porting plan](LIVING_ISLANDS_PORTING_PLAN_2026_12.md). Grounded in the rehearsal candidate
(`rehearsal/preview-readiness-dec01`): migrations up to `202611260062`, the routers and repositories
in `services/learning_api`, and Alvaro's prototype contracts in
[PR #714](https://github.com/Willedward/asean_academy/pull/714) (`api-types.ts`, the rules files and
`HANDOVER.md` section 3). Everything below is a proposal. Items marked **Decision** need William.

## Summary

The prototype needs two kinds of backend work. Group B (about 35 markers) extends records the API
already keeps: retries, lesson progress, attempts, profiles, practice sessions and reserve pools.
Several of these are smaller than the porting plan assumed: `eventual_correct_percentage` ("right in
the end"), the last checkpoint percentage and reserve-variant retries already exist. Group C (about
60 markers) is new product: family accounts and consent, guest checks, the waitlist, groups, quests,
the word ladder, a maths mock, billing and human tutoring. The design keeps the current shape: one
FastAPI process, PostgreSQL through server-side repositories, additive migrations, RLS on with no
browser grants, append-only evidence for anything that records consent, money, points or marks, and
OpenAPI-generated types in the web app. The main architectural choice is to keep the learner's own
Google account and invitation as the identity for the beta (P1). Family accounts are added later as a
separate guardian layer linked to existing learner accounts, so no learner record has to move.

## Sequencing

| # | Feature | Group | When | Size | Blocked by |
| --- | --- | --- | --- | --- | --- |
| 1 | Server date and learner clock | B | Beta, first | S | Pilot timezone (`Asia/Jakarta` proposed) |
| 2 | Learner profile fields | B | Beta | S | P4 safe lists for nickname and avatar |
| 3 | Maths review queue endpoint | B | Beta | M | P2 schedule decision |
| 4 | Progress extensions | B | Beta | S–M | P3 progress words |
| 5 | Mixed practice sessions | B | Beta | M | P2; reserve capacity per unit |
| 6 | Protected question pool exposure | B | Beta | S | None |
| 7 | GAT and league production paths | B | Beta | M each | GAT blueprint (step 3); reward rules (step 6) |
| 8 | Waitlist | C | Before recruitment if the landing page is used | S–M | Step 4 notice and retention; step 8 channel |
| 9 | Family accounts, consent, parent dashboard | C | After beta, before paid pilot | L | P1; step 4 |
| 10 | Monthly parent report | C | After 9 | M | Step 8 messaging provider |
| 11 | Guest short check | C | After 9 | M | 9 |
| 12 | Billing and plans | C | Paid pilot | L | Step 7 collector and terms |
| 13 | Quests, freezes, milestones | C | After beta | M | Step 6; P4 |
| 14 | Groups and cheers | C | After beta | L | 9 (parent approval); step 6 |
| 15 | English word ladder | C | After beta | M | English route (step 3); P2 |
| 16 | Maths full mock | C | If P5 keeps it | M | P5; mock form review |
| 17 | Human tutoring | C | Out of beta scope | L | P6 |

## Conventions for all new work

- **Migrations:** one additive file per feature in `supabase/migrations`, named
  `YYYYMMDDNNNN_<feature>.sql`. Each must pass `scripts/check_migration_safety.py` and the populated
  upgrade test. Raise the API schema floor only for routes that need the new tables.
- **Access:** enable RLS and revoke `anon`/`authenticated` grants, as for engagement and payment tables.
  All reads and writes go through repositories that set `request.jwt.claim.sub`.
- **Evidence:** consent, marks, points, payments and audit rows are append-only. Corrections are
  compensating rows, enforced by a trigger, following `guard_engagement_xp_evidence` and the payment
  guards. Mutable "current state" rows are derived caches that can be rebuilt from evidence.
- **Idempotency:** every learner mutation that can be retried takes an `Idempotency-Key`, stored with a
  request fingerprint, as in `practice_session_idempotency_keys`.
- **Time:** the server assigns every timestamp. Days and weeks use the engagement policy's pinned IANA
  timezone (`activity_day`, `week_start` in `engagement_policy.py`). Client times are stored only as
  supplementary evidence (for example `consentAt`).
- **Deletion:** every new learner-owned table joins `account_deletion_repository.py`'s owned-table list
  and its preview counts, with a test.
- **Rate limits:** new mutation routes declare a policy in `abuse.py` and use `_rate_limit_dependency`.

## Group B: extending what exists

### 1. Server date and learner clock

**Serves:** `lib/dates.ts:6,11`, `spaced-ladder.ts:32`, `student-store.ts:161` and every screen that
counts days.

**Design:** add a `clock` object to `GET /api/v1/learning-home` and `GET /api/v1/me`:
`server_time` (UTC), `timezone`, `local_date`, `week_start` and `policy_key`. Use the engagement
policy's timezone when the learner has an engagement account. Otherwise use a configured pilot default.
The browser calls `setToday(local_date)` once from the per-student provider. No new table.

**Server rules:** the client never sends "today". Due dates, streak days and week boundaries are
computed on the server.

**Tests:** unit tests for the DST-free Jakarta day boundary and a learner with no engagement account;
API contract test. **Size:** S.

### 2. Learner profile fields

**Serves:** `pages/me/data.ts:14-19`, `student-store.ts:12,62`, `sample-player.ts:5`, `lib/look.ts`
(W86), `league-store.ts` (nickname and avatar), `first-visit.tsx:36`.

**Data model:** add a `learner_preferences` table rather than widening `profiles`, because `profiles`
also holds staff and its role column is security-relevant:

| Column | Type | Notes |
| --- | --- | --- |
| `student_id` | uuid PK → `auth.users` | Cascade on delete |
| `hornbill_name` | text | 1–24 characters, letters and spaces only; screened against a block list |
| `look` | text null | `explorer` or `focus`; null means the track default |
| `test_month` | text null | `YYYY-MM` or `unsure` |
| `league_nickname_key` | text null | Key into a server-held safe list, never free text |
| `avatar_key` | text null | Key into a server-held safe list |
| `updated_at` | timestamptz | |

`track` stays on `profiles.target_track` and the enrolment.

**Endpoints:** `GET /api/v1/me` returns `preferences`. `PATCH /api/v1/me/preferences` updates the
fields above; student role only. `GET /api/v1/me/safe-names` returns the allowed nickname and avatar
keys with display text.

**Server rules:** nicknames and avatars only come from the safe lists (`league-rules.ts` lists). The
public league alias stays `Hornbill <hex>` until step 6 approves showing the chosen nickname.

**Privacy:** the hornbill name is free text written by a child. Keep it private to the learner and
their guardian; never show it in leagues or groups. **Tests:** validation, block list, deletion
coverage. **Size:** S.

### 3. Maths review queue

**Serves:** `retry-rules.ts:34,151,165,227`, `spaced-ladder.ts:83,147`, `try-again-page.tsx:28`,
`practise-page.tsx:57,70`, `review-session.tsx:36`.

**Today:** `question_progress` already holds `due_at`, `interval_days` (2/4/7/14), `review_stage`,
`review_streak` and `last_resolution`, with the index `question_progress_due_selection_idx`.
`retry_review` sessions already serve a same-skill `adaptive_reserve` variant and record
`session_questions.retry_origin_question_id`. The API only exposes counts
(`scheduled_retry_count`, `next_retry_due_at`).

**Endpoint:** `GET /api/v1/review-queue?course_key=&state=due|scheduled|cleared&cursor=`; student role.
Each row returns `question_key`, `lesson_key`, `lesson_title`, `unit_key`, `reason` (from
`last_resolution`), `review_stage`, `stage_count`, `interval_days`, `due_at`, `due_in_days` (from the
learner clock) and `variant_available` (true when the unit has an unused reserve variant). It never
returns stems, answers or reserve keys. A Try again session is still started with the existing
`POST /api/v1/practice-sessions` in `retry_review` mode.

**Decision (P2):** the prototype's ladder is 1/3/7/16/35 days, five steps, with a "squeeze" before the
test date. The database constrains `interval_days in (2, 4, 7, 14)` and `review_stage between 0 and 3`.
Recommendation for the beta: keep the backend ladder and show its real stages ("Step 2 of 4"). If
William adopts the new ladder later, add a versioned retry policy key on `question_progress`, widen the
constraints in a new migration and keep old rows on their original policy. Do not change intervals of
rows already scheduled.

**Tests:** pagination and ordering by `due_at`; learner isolation; no answer fields in the response
(schema test); PostgreSQL test against real retry rows. **Size:** M.

### 4. Progress extensions

**Serves:** `lib/mastery.ts:3,120`, `pages/me/data.ts:90-95,119,190-210`, `calm-ui.tsx:178,230`,
`streak-page.tsx:25-30`, `island-mastered.tsx:15`, `misc/celebration.tsx:26`,
`misc/state-screen.tsx:58-62`.

**Already available:** `LessonProgressResponse.eventual_correct_percentage` ("right in the end"),
`CheckpointProgressResponse.last_percentage` (last checkpoint score), lesson states and
`mastery_events`.

**Additions:**

- `GET /api/v1/progress/lessons/{lesson_key}/history`: completed practice sessions for one lesson, with
  `completed_at`, `mode`, `question_count`, `correct_first_try`, `eventual_correct_percentage` and
  `hints_used`. Derived from `practice_sessions`, `session_questions` and `attempts`. No new table.
- `GET /api/v1/progress/practice-days?from=&to=`: local dates with qualifying activity. Derived from
  attempts and lesson completions using the learner clock. If the engagement account exists, use the
  same qualifying-day rule as `streak_summary` so the calendar and the streak agree.
- Progress words: map `in_progress`/`practice_completed` to Started, `proficient` to Learned and
  `mastered` to Mastered in one server-side function returned as `progress_word`. **Decision (P3):**
  the five mastery levels in `lib/mastery.ts` need a defined rule before they can be served.

**Tests:** derivation against seeded sessions; timezone boundary for practice days; contract tests.
**Size:** S–M.

### 5. Mixed practice sessions

**Serves:** `content/types.ts:89`, `practice-paper.tsx:31,76`, `review/mixed-practice.ts`.

**Design:** add `mixed_practice` to `PracticeMode` and the `practice_sessions` scope check. The scope
holds `lesson_keys` (finished lessons only, server-validated) and a `source_lesson_key` per
`session_questions` row, so the screen can show "N1 · Lesson 2". Selection reuses
`lesson_practice` pools only, never `unit_checkpoint` or `adaptive_reserve` items. Server marking,
retries and progress updates go through the existing attempt path. Mixed sessions update question
progress, not lesson completion.

**Server rules:** lessons must be at least `practice_completed` for this learner. Limit session size and
one active mixed session per learner (partial unique index like
`practice_sessions_one_active_lesson_idx`).

**Tests:** selection excludes protected pools; unfinished lessons rejected; concurrent creation;
PostgreSQL integration. **Size:** M.

### 6. Protected question pool

**Serves:** `content/protected.ts:5`, `lib/words.ts` (exclusion), `tutor-source.ts` (no tutor on
protected forms).

**Today:** pool types `lesson_practice`, `unit_checkpoint` and `adaptive_reserve` exist in
`course_models.py`. Diagnostic and GAT forms are separate protected records, and
`202611170059_protected_evidence_api_only.sql` keeps their evidence API-only.

**Design:** no new data. After the port, the browser never holds a question bank, so the client list is
deleted. The API already decides what each session serves. Add `protected: bool` to question payloads
so the tutor panel can hide itself, and keep the existing server-side tutor refusal. **Size:** S.

### 7. GAT and league production paths

The prototype's GAT (`gat-screen.tsx:36`, `gat-state.ts:138`, `practise-page.tsx:89`) and league
(`league-*.ts`) screens map onto the test-mode routes `/api/v1/test/gat/*` and
`/api/v1/test/engagement/*`. Promoting them is existing roadmap work, not new architecture: production
routes with the same contracts, gated by approved GAT content and the step 6 reward rules.

Differences the port must settle with Alvaro:

| Prototype rule | Backend today | Proposal |
| --- | --- | --- |
| 10 divisions, groups of about 20, promotion and demotion zones | One league per cohort, weekly ranking, no divisions | Add divisions as a later migration (`engagement_divisions`, `division` on memberships) after the beta |
| 10 points per right answer, 20 per level gained, 300 a day | XP per completed lesson, practice or checkpoint, policy daily cap | Keep completion-based XP for the beta. Per-answer points need a new `action` value and abuse review |
| Nickname from a safe list | Generated `Hornbill <hex>` alias | Use the safe-list key from feature 2 once step 6 approves |
| Cheers between members | None | After the beta, with groups (feature 14) |
| League off for under 13 until a parent turns it on | Opt-in off by default; learner controls it | Before family accounts, keep the learner opt-in off by default. With family accounts, require a guardian `league` consent for under-13s |

## Group C: new backend features

### 8. Waitlist

**Serves:** `misc/interest-page.tsx:26-546` and the `WaitlistRequest`/`WaitlistResult` proposal.

**Data model:**

- `waitlist_entries`: `id`, `whatsapp_e164` (unique per active entry), `whatsapp_sha256`, `parent_name`,
  `who` (`parent`/`student`), `grade` (`sd5`, `sd6`, `smp7`, `smp8`, `other`), `wants_early`, `lang`,
  `source`, `status` (`queued`, `invited`, `withdrawn`), `created_at`, `updated_at`.
- `waitlist_consent_events` (append-only): `entry_id`, `action` (`granted`/`withdrawn`),
  `notice_version`, `client_consent_at`, `server_received_at`, `request_id`, `ip_sha256`.

**Endpoint:** `POST /api/v1/waitlist` (no authentication). Returns `joined`, `already`, `full` or an error
reason as proposed. The honeypot (`website` non-empty) answers `joined` and stores nothing.
`GET /api/v1/admin/waitlist` and `POST /api/v1/admin/waitlist/{id}/invite` for staff (`content_admin`
or `academic_admin`, with an audit event).

**Server rules:** normalise the number to E.164; the "already" check happens here. Rate limit per IP hash
and per number in `api_rate_limit_counters`. `full` comes from a configured early-access capacity.

**Privacy (step 4, step 8):** the form collects a parent's name and phone number and a child's grade.
Store no child name. Retention period, the privacy notice version and the withdrawal route must be
approved before launch. **Decision:** whether the landing page and waitlist are needed before the
invited beta. **Tests:** honeypot, duplicates, rate limits, consent event written in the same
transaction, admin access. **Size:** S–M.

### 9. Family accounts, consent and parent dashboard

**Serves:** `signup/*` (17), `parent/parent-data.ts`, `parent/parent-store.ts`, `plan-lock.tsx:26,30`,
`parent-group-card.tsx:7`, `child-alone.tsx:9`.

**Coexistence with today's sign-in:** learners sign in with their own Google account and accept a
`beta_invitations` code (`POST /api/v1/onboarding/accept-invitation`). Keep that unchanged. Add a
guardian layer beside it:

- A guardian is an `auth.users` identity (Google or Supabase email one-time code) with a row in
  `guardian_accounts`. Do **not** add `guardian` to `academy_user_role`: that enum drives staff access,
  and a separate table keeps parent access out of every admin check.
- `guardian_learner_links` connects a guardian to an existing learner account. The link is created by a
  one-time link code that the guardian generates and the learner redeems while signed in, or by a staff
  invitation that names both email addresses. Existing beta learners are linked without moving any data.
- The prototype's child sign-in by code (`DIMAS-4821`) needs a new authentication method. Recommendation:
  defer it. Children use Google or an email one-time code through Supabase Auth.

**Data model:**

| Table | Purpose | Mutability |
| --- | --- | --- |
| `guardian_accounts` | `user_id`, `display_name`, `whatsapp_e164`, `verified_with`, `lang`, `created_at` | Mutable profile |
| `guardian_learner_links` | `guardian_id`, `student_id`, `relationship`, `status` (`pending`, `active`, `revoked`), `created_at`, `revoked_at` | State changes audited |
| `guardian_link_codes` | Hashed one-time codes with expiry and use count, like `beta_invitations` | Single use |
| `learner_consent_events` | `student_id`, `guardian_id`, `consent_key` (`learning`, `ai_tutor`, `recordings`, `monthly_report`, `marketing`, `league`, `groups`), `action`, `notice_version`, `age_band`, `client_at`, `created_at`, `request_id` | Append-only, guarded by a trigger |
| `learner_consent_state` | Current value per key, derived from the events | Rebuildable cache |

Map the existing `english_essay_processing_consent_events` into this model as the `essay_processing`
key, or keep it separate and show both. **Decision:** essay consent is already a release gate with its
own policy version, so merging needs care.

**Endpoints:**

| Method and path | Role | Purpose |
| --- | --- | --- |
| `POST /api/v1/guardians` | Signed-in user with no learner role conflict | Create a guardian account |
| `POST /api/v1/guardians/link-codes` | Guardian | Make a code for a child |
| `POST /api/v1/me/guardian-link` | Student | Redeem the code |
| `GET /api/v1/guardians/children` | Guardian | Linked children and consent state |
| `POST /api/v1/guardians/children/{id}/consents` | Guardian | Record consent changes (one event per changed key) |
| `GET /api/v1/guardians/children/{id}/summary` | Guardian with active link | Dashboard: progress words per subject, practice days, streak, latest checkpoint and diagnostic results |

**Server rules:** every guardian read checks an active link. A required consent (`learning`) missing
blocks learner data collection for under-18s once enforcement is switched on. AI tutor and essay
routes check their consent keys before calling a provider. The age band is computed on the server from
the birth month and year.

**Privacy (step 4):** Indonesian law (UU PDP) and the prototype's PP Tunas note require verified parental
consent before a child's data is stored. Step 4 must approve the notice text, the consent keys, how
consent is verified, retention, and what existing beta learners need before enforcement starts.
Guardians see summaries, not answers, essays or tutor transcripts, unless step 4 decides otherwise.

**Tests:** link isolation (one guardian cannot read another's child); revoked links; consent event
immutability; the age-band boundary; deletion of a learner removes links and consent state but keeps
anonymised consent evidence if step 4 requires it; browser journey for guardian sign-up, link and
dashboard. **Size:** L.

### 10. Monthly parent report

**Serves:** `parent/month-report.ts:11-174`, `parent-store.ts:29,30`.

**Design:** a scheduled job builds one immutable `guardian_monthly_reports` row per linked child per
month (`period_start`, `period_end`, `payload` JSON with a schema version, `generated_at`). The payload
is computed from the same derivations as the dashboard. Delivery is a separate
`guardian_report_deliveries` outbox (`channel` email or WhatsApp, `status`, attempts), drained like
`engagement_completion_outbox`. `GET /api/v1/guardians/children/{id}/reports` lists reports. Sending
requires the `monthly_report` consent. **Depends on:** a messaging provider and templates (step 8).
**Size:** M.

### 11. Guest short check

**Serves:** `start/short-check.ts:19,56,106`, `short-check-store.ts:5`, `readiness-check.tsx:23`,
`readiness-data.ts:162`.

**Design:** add a `short` diagnostic form purpose with its own reviewed form. Guests receive a signed,
expiring guest token from `POST /api/v1/guest-checks`. Responses are stored in `guest_check_sessions`
and `guest_check_responses` with no personal data. At sign-up, `POST /api/v1/me/guest-checks/{id}/claim`
copies the result into the learner's diagnostic results once and marks the guest session claimed.
Unclaimed guest data is deleted after a short retention period (job).

**Server rules:** server marking; the guest token is bound to the session; rate limit by IP hash; the
short form never shares items with the full diagnostic or checkpoints. **Depends on:** family accounts
(the claim happens at family sign-up) and a reviewed short form. **Size:** M.

### 12. Billing and plans

**Serves:** `billing/plan-rules.ts:14,154`, `billing/plan-store.ts:3,30`, `signup/parent-billing.tsx:12`,
`plan-lock.tsx`.

**Design:** build on the synthetic payment foundation (`payment_test_*`, `fake_payment_gateway.py`). Keep
its rules: immutable versioned offers, server-held prices in whole IDR, payer and learner kept separate,
signed notifications, receipt replay protection, and one transaction for the receipt, order state and
entitlement. Production adds:

- Production tables mirroring the test ones (`payment_offers`, `payment_orders`, `payment_events`,
  `access_entitlements`), with the payer as a guardian (feature 9).
- `plan_capabilities` derived from active entitlements: `full`, or `free` with the locks in
  `plan-rules.ts` (lessons after Lesson 1, checkpoints, AI tutor). `GET /api/v1/me/plan` returns the plan
  and remaining free worked solutions for the week.
- Server enforcement: practice, lesson, checkpoint and tutor routes check capabilities. The client's
  lock screens are display only.
- Discount codes (`creator`, webinar credit) as `payment_discount_codes` and redemptions, validated on the
  server.
- Subscriptions and renewals depend on the provider. The foundation deliberately has none.

**During the beta** everything is open, so `GET /api/v1/me/plan` returns `beta_full` and no money flows.
**Depends on:** step 7 collector, prices, refund rules and accounting. **Size:** L.

### 13. Quests, streak freezes and milestones

**Serves:** `quests-page.tsx:31,40,43`, `streak-page.tsx:27,30`, `HomeState` in `api-types.ts`.

**Design:** extend the engagement module. Quests are policy-defined daily targets evaluated on the server
from completion events (`engagement_quest_completions`, one row per learner, quest key and local day,
append-only). Freezes would need a `engagement_streak_adjustments` ledger. The foundation deliberately has
"no freeze or purchasable protection", so freezes are a new policy decision. Milestones are XP or
streak thresholds recorded once in `engagement_milestone_awards`.

**Server rules:** quests and milestones award XP only through `engagement_xp_events` with the daily cap.
**Depends on:** step 6. **Size:** M.

### 14. Groups and cheers

**Serves:** `group/*` (8), `parent-group-card.tsx:7`.

**Data model:** `study_groups` (`id`, `code` unique from `CODE_CHARS`, `created_by`, `created_at`,
`closed_at`), `study_group_members` (`group_id`, `student_id`, `status` `waiting`/`member`/`removed`,
`guardian_approved_at`; a learner in at most one active group), `study_group_plank_events`
(append-only, `source_key` unique, `planks`, `local_day`, `week_start`) and `cheer_events`
(append-only, preset `cheer_key` only).

**Endpoints:** create, join by code, leave, guardian approve or decline, list my group, send cheer. All
under `/api/v1/groups` and `/api/v1/guardians/children/{id}/group-requests`.

**Server rules (from `group-rules.ts`):** 3–6 members, waiting members hold a seat, a guardian must
approve before membership counts, at most 6 planks per member per day, bridge size 10 planks per member,
weekly reset on the policy week, +50 XP once a week through the XP ledger, cheers limited per day and per
friend, preset only. Members see only the first name entered by the guardian and the hornbill.

**Privacy (step 4, step 6):** this is the only feature where children see other children by first name.
It needs explicit guardian consent (`groups` key), no free text, and moderation and reporting routes.
**Size:** L.

### 15. English word ladder

**Serves:** `lib/words.ts:240`, `practise-page.tsx:75,85`, `MapProgress.english.wordsMet/wordsDue`.

**Design:** `english_word_progress` (`student_id`, `question_key` of the `vocabulary_in_context` part,
`step` 0–6, `due_on` date, `learned_at`, `updated_at`) and append-only `english_word_review_attempts`.
Words enter when the learner meets a vocabulary item in a lesson or practice, recorded from
`english_objective_attempts`. `GET /api/v1/english/words?state=due|met|learned` and
`POST /api/v1/english/word-reviews` (server-marked). Exclude protected questions, as `lib/words.ts`
already does. **Decision (P2):** the prototype uses the 1/3/7/16/35 ladder for words. Words have no
existing schedule, so this ladder can be adopted here without changing maths retries.
**Depends on:** English route (step 3). **Size:** M.

### 16. Maths full mock with a server-held deadline

**Serves:** `mocks/maths-mock.tsx:31`, `maths-mock-rules.ts:182`, `lib/countdown.ts:12`.

**Design:** reuse the GAT session pattern (`gat_sessions.deadline_at`, `gat_responses`, `gat_save_keys`):
`maths_mock_forms` (reviewed, protected), `maths_mock_sessions` with `started_at` and `deadline_at`
fixed at creation, autosaved responses, and server marking on submit or on the first request after the
deadline. Results feed progress but not lesson completion. No tutor or hints. **Depends on:** P5 and a
reviewed mock form. **Size:** M.

### 17. Human tutoring (out of beta scope)

`tutoring/*` (11 markers) needs tutor accounts and rosters, session packs, bookings, meeting links,
ratings, homework and tutor reports. It is a separate business with its own safeguarding duties
(adult tutors with minors, recordings and payments to tutors). Do not start it before P6 is decided.
Keep it separate from the AI tutor module. **Size:** L.

## Cross-cutting

**API contract and types.** Every new route is a Pydantic contract with an `operation_id`. Run
`corepack pnpm openapi:generate` to refresh `services/learning_api/openapi.json` and
`apps/web/src/lib/api/schema.d.ts`. The ported screens call the API through `apps/web/src/lib/api/*`
helpers built on `openapi-fetch`, not hand-written fetches. Replace the prototype's `api-types.ts`
shapes with generated types, keeping view models in `map-builder.ts`. Stay on `/api/v1` and make only
additive changes. A breaking change gets a new operation and a deprecation note.

**Client state after the port.** The browser holds only what the signed-in student has fetched, in
per-student React providers (the safety fix for audit F-024). Server state is the source of truth.
Mutations go to the API and refresh the relevant query. Nothing is stored in module-level singletons
on the Next.js server.

**Background jobs.** The API already drains outboxes (essay worker leases, engagement completion
delivery). New jobs follow the same lease-and-outbox pattern and are idempotent: monthly report build
and delivery, guest-check cleanup, waitlist retention cleanup, league and group weekly rollover
(computed windows, no destructive reset, as in the engagement foundation), and quest evaluation if it
is not done inline. Run them from the existing worker process or a scheduled command, with a status
endpoint under `/api/v1/admin/operations`.

**Observability.** Use the existing structured logging and request IDs (`observability.py`). Add
counters for waitlist joins and rejections, consent changes, guardian link failures, review-queue
latency, job lag and outbox backlog. Never log consent payloads, phone numbers, child names or essay
text, consistent with the current privacy controls.

## Open decisions for William

1. **P1:** keep invitation plus the learner's own Google account for the beta; add guardian accounts
   linked to existing learners afterwards. Defer child sign-in by code.
2. **P2:** keep the 2/4/7/14 maths retry ladder for the beta; adopt 1/3/7/16/35 only for the new word
   ladder; revisit maths with a versioned policy later.
3. **P3:** approve the Started/Learned/Mastered mapping to existing lesson states; define the five
   mastery levels before serving them.
4. **P4 and step 6:** safe lists for nicknames and avatars; whether league divisions and per-answer points
   replace completion XP; whether quests, freezes and milestones are in scope.
5. **Step 4:** consent keys, verification method, notice version, retention, guardian visibility, and
   when enforcement starts for existing beta learners. Whether essay consent merges into the general
   consent model.
6. **Pilot timezone** for the learner clock (`Asia/Jakarta` proposed).
7. **Waitlist:** needed before the invited beta or not; retention period and early-access capacity.
8. **P5:** whether the maths full mock is in scope.
9. **Step 7:** collector, prices and discount rules before production billing.
10. **P6:** human tutoring stays out of scope until a separate decision.
