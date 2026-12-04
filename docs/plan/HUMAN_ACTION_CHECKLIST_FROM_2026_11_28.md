# Post-finals human checklist and engineering handoff

Updated 29 November 2026, Asia/Singapore. Repository baseline for this checklist is
`bd22d4e6` on `audit/reconcile-2026-11-16`. On that commit all 32 local Chromium journeys
passed, including the simulated essay timeout and retry. GAT has a draft-only assessment
foundation, staff inventory and synthetic learner journey. Leagues have a reward ledger,
verified Maths and English completion delivery and a synthetic opt-in learner journey.
Essay marking has a simulated queue and recovery journey. Payments and cost extraction
have test foundations. Verify the current hosted candidate, content decisions and external
accounts at restart. [Project handoff](CURRENT_PROJECT_HANDOFF.md),
[GAT rehearsal](evidence/GAT_TEST_LEARNER_FLOW_2026_11_28.md),
[League rehearsal](evidence/ENGAGEMENT_TEST_LEARNER_FLOW_2026_11_28.md),
[Essay rehearsal](evidence/ESSAY_JOB_ORCHESTRATION_2026_11_29.md),
[Payment foundation](billing/FAKE_PAYMENT_FOUNDATION.md).

**Working target, subject to evidence** — invited free beta in late December 2026, then a small paid pilot in early
January 2027. Both include Maths, English, GAT, leagues, real automated essay feedback
and the tutor. Retain the roadmap's 14 meaningful beta days
before charging families. William and Alvaro each report 30–40 total hours
per week, including other work. Use completed work and remaining gates before
forecasting a date. [Launch roadmap](LAUNCH_EXECUTION_ROADMAP_2026_11_16.md).

**Scope decisions, 3 December 2026 (William):** the league moves to January and is not in the December
beta. GAT stays in the December beta, so its blueprint in step 3 is now urgent. The AI tutor needs no parent
consent; essay feedback keeps its guardian consent gate. These override the target above where they differ.
The paid pilot does not wait for a witnessed league rollover.

**Scope decisions, 4 December 2026 (William):** AI essay feedback is not in the first beta and is built in parallel,
so its calibration and consent steps (5 and 10) no longer hold up the beta. Maths, English and GAT keep their
full scope; the beta does not start with fewer topics. Plans for more questions and new entry levels are in
[Growing the question bank](content/QUESTION_BANK_EXPANSION_WORKFLOW_2026_12.md).

## Human actions in execution order

Start with access in step 1, then let steps 2–8 overlap as work becomes ready. Begin step 9
as soon as reviewer access works and the first batches are stable. Steps 10–13 require
specific builds or evidence from the engineering section below. Engineering can start
once the decisions for its own work package are recorded.

For each unchecked action, record the named owner, next checkpoint, affected revision or policy,
decision and evidence link. Owners other than William are proposed. Keep credentials,
raw essays, guardian records and bank or customer documents in approved private storage.

### 1. Confirm access and the release candidate

- [ ] **William** chooses the integration owner and release route. Confirm the GitHub
  branch and PR state, how the selected commit reaches the protected production workflow,
  who can deploy and roll back, and where staging/review and learner environments live.
  Confirm access to hosting, Supabase, Google OAuth, DNS and secret stores. Approve the
  learner hosting budget and primary domain. Record Git SHA, API/web runtime identities
  and schema version. The rehearsal at `bd22d4e6` had browser evidence for that exact
  commit and still needed fresh startup and launch-readiness reports. Engineering can
  collect the reports after the environment and candidate are chosen.
- [ ] **William and one reviewer** sign in with Google in a private window using a
  fresh invitation. Verify that the reviewer sees the correct content scope and a
  learner or ordinary account cannot access reviewer material. Check wrong-email and
  revoked invitations, and confirm reviewer identity, permitted roles and access to
  the current packets. Give reviewers the verified review URL and assignment list.
  [Maths reviewer guide](MATH_REVIEWER_GUIDE.md), [Beta operations](operations/BETA_OPERATIONS.md),
  [Deployment runbook](operations/DEPLOYMENT_AUTOMATION_OBSERVABILITY.md).

**Hosted access rehearsal, 2 December 2026 (William; review release `24c7ada`):**
The four-item diagnostic packet loaded, a reviewer session opened the packet, and
an enrolled student account was denied `/admin/content`. A wrong-email attempt
was rejected without increasing the active-student count; the unused invitation
was revoked, then its intended email was also denied. The invitation list showed
the accepted invitation as exhausted `1/1` and the revoked invitation as `0/1`.
The hosted API reported database, schema and content ready at schema
`202611020047`; anonymous sign-out redirected to the public `/login` URL.
Evidence: William's screenshots in the 2 December rehearsal conversation and
[hotfix PR #709](https://github.com/Willedward/asean_academy/pull/709).
This closes the access-control rehearsal. Before checking off the actions above,
record the named reviewer's verified role and assignment handoff, and complete the
release-owner, production-route, hosting-access, budget, domain and exact-candidate
report decisions.

### 2. Run review and ownership as capacity allows

- [ ] **William and Alvaro** pull the next ready Maths, English or GAT review item
  within the agreed beta scope, assigning the actual reviewer when work begins.
  Record current-revision academic and editorial decisions, corrections and blockers
  in the [step 2 working board](STEP_2_OWNER_AND_REVIEW_CAPACITY_ROSTER_2026_12.md)
  or authoritative review system. Start with the ready Maths packets listed there;
  continue step 3's content decisions in parallel. Timing is useful when easy to
  capture, but it is not a prerequisite to progress.
- [ ] **William** confirms an essay calibrator and publication/safeguarding owner
  before those features are released. Confirm Alvaro's proposed business/finance
  and first-response support roles, plus reachable deployment, incident and payment
  backups before inviting external learners. Record holiday gaps when known.
- [ ] **William and subject reviewers** check completed work, remaining scope and
  blockers on **6 December**, then regularly. Make a date forecast only when the
  observed throughput supports one. Keep the roadmap's
  [capacity model](LAUNCH_EXECUTION_ROADMAP_2026_11_16.md#human-review-is-a-separate-capacity-budget)
  as a planning reference, not a weekly quota.

**Step 2 status, 2 December:** William and Alvaro intend an equal share of Maths,
English, GAT and editorial review as available. Their 30–40 hours each include
other work. William is proposed for publication, safeguarding/privacy and incident
leadership; Alvaro is proposed for business/finance and support. Specific packet
assignments, essay calibration and live-operation backups remain open. Work can
continue while those are resolved; required review approvals and release safeguards
still apply.

### 3. Freeze the beta scope and resolve content decisions

- [ ] **William and the Maths lead** settle whether to reopen N2, how to bring the
  five legacy N1 seed questions under batch ownership and fix answer-revealing alt text,
  the intended reading of `n5-l1-515`, and the diagnostic outcome tags
  **B13, E13, B28, E27 and E28**. Agree how to correct their shared plan across the
  19 diagnostic manifests. Decide whether a production Maths full mock is a pilot
  promise. The 38-item baseline and endline are separate diagnostic forms. A promised
  full mock needs its own content, runtime and review.
- [ ] **William and the English lead** choose the actual first learner route, which
  lessons/forms it exposes, the diagnostic design and any English mocks offered in the
  pilot. Provide the approved scope and assessment inventory to reviewers.
- [ ] **GAT lead and William** approve reasoning families, practice/lesson scope,
  form lengths, timing, difficulty, scoring and baseline/endline equivalence. The
  roadmap sizing of 60 practice items, 30 baseline, 30 endline and eight strategy
  lessons is a proposal. Agree eligibility, attempts/retakes and how results are
  described to families. Secure rights-cleared references and diagrams for all subjects
  and use original or licensed passages, questions and assets. Record provenance.
  [Reconciliation decisions](evidence/REPOSITORY_RECONCILIATION_AUDIT_2026_11_16.md),
  [Roadmap scope](LAUNCH_EXECUTION_ROADMAP_2026_11_16.md#3-release-scope-that-is-small-enough-to-estimate).

### 4. Agree safeguarding, consent and data handling

- [ ] **William, the privacy/safeguarding owner and qualified local advisers as needed**
  decide cohort ages and eligibility, how learners, consenting guardians and payers are
  verified and linked, and what each can see. Approve plain-language privacy/AI notices,
  consent grant, expiry and revocation, student-data access/export/deletion, retention,
  raw essay and provider data handling, and how a parent reports a concern or appeals
  feedback. Name who can act on requests and suspend a feature. Store actual consent
  evidence privately and use the application's supported record for each learner.
  [Privacy operations](operations/B3_OPERATIONAL_PRIVACY_RELEASE_CONTROLS.md),
  [Essay release and consent controls](content/english/ENGLISH_ESSAY_LIVE_RELEASE_GATE.md).

### 5. Choose the AI configuration and prepare calibration

- [ ] **William, the educators and privacy owner** select the real essay provider/model
  candidate and confirm the tutor pilot configuration. Approve production API accounts,
  spending caps, timeout and suspension expectations, data-processing terms, retention,
  region and subprocessors before transmitting private examples. Record the exact
  provider/model/prompt/rubric/policy to evaluate. Set the learner-facing description,
  limits and appeals path. Budget production inference separately from Claude/Codex
  development subscriptions.
- [ ] **English calibrator** selects 12–16 authorised private essay anchors pinned to
  the exact prompts and rubric. Score every anchor once by criterion and cover weak
  through strong work, off-topic, memorised, very short, error-heavy and adversarial
  inputs. Prepare to observe two real provider captures per anchor in step 10.
  [Calibration criteria](content/english/ENGLISH_ESSAY_CALIBRATION_GATE.md),
  [Tutor integration and safety outcomes](platform/AI_TUTOR_FRONTEND_BACKEND_HANDOFF.md).

### 6. Approve production reward and league rules

**Timing:** for January, decided 3 December.

- [ ] **William and the safeguarding/product owner** choose eligible users and cohorts,
  which verified activities earn XP or extend a streak, GAT eligibility, caps,
  duplicate/late-event treatment, timezone and cutoff, weekly reset, tie rule,
  pseudonyms, visibility, opt-in and immediate opt-out. Confirm private progress stays
  available on opt-out. Record a policy version and examples for engineering tests.
  [Engagement foundation](platform/ENGAGEMENT_FOUNDATION.md),
  [Verified completion delivery](platform/ENGAGEMENT_COMPLETION_DELIVERY.md).

### 7. Start bank or gateway setup and freeze commercial terms

- [ ] **William and proposed business owner Alvaro** confirm the Indonesian collecting
  entity and authorised bank account. Obtain actual eligibility, onboarding documents,
  channel activation, sandbox/API access, fees, confirmation latency, payout reports
  and refund/support terms. Compare a trusted direct bank feed with one third-party
  collector. Decide which domestic methods are promised and whether foreign-issued
  Malaysian or Vietnamese cards are in the first pilot. Confirm the actual enabled
  channels before making a public promise. Bank route and provider are currently open.
- [ ] **The business owner and William** approve a versioned offer with IDR price,
  included subjects and quotas, service interval and access start, payment expiry/late
  credit, renewal or repurchase, duplicate purchases, refunds, discrepancies and
  disputes. Specify what the payer sees and how support handles failed linking or a
  payment held for review. The roadmap proposes one one-off pass. Record any approved
  change before engineering prices orders.
- [ ] **The business owner and accountant** approve who can verify credits, approve
  refunds/expenses, view private exports and close or reopen a month. Agree plan and
  learner counts, sales/refunds/fees/payouts, cost categories, receipt and applicable
  tax/accounting treatment, reporting timezone, IDR FX source/date/rounding, and
  reconciliation/retention rules. Decide the acceptable activation delay. Consider a
  staffed, explicitly disclosed manual transfer pilot only as a separate decision if
  trusted automatic confirmation is unavailable. A payer screenshot can open a support
  case. Bank-origin evidence is required to confirm a credit.
  [Payment route scorecard and billing decisions](billing/BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md#3-decisions-required-at-m0-2830-november).

### 8. Arrange communications, support and recruitment

- [ ] **Alvaro or the named business owner** confirms the invited cohort, messaging
  schedule and landing-page copy, scope claims and approved branding. Check the
  applicable official scholarship calendar before quoting dates. Use permissioned
  testimonials and authorised source material. Decide whether to make videos or run a
  webinar. Keep referrals and broader campaigns optional unless separately approved.
- [ ] **William and the support owner** approve the public inbox, WhatsApp link,
  sending domain, access and receipt email wording, privacy/AI notices, help and
  refund wording, support hours and holiday cover. Test that a message sent from a
  phone reaches a named responder. Prepare private triage for access/payment problems,
  content reports, appeals, data requests and safeguarding. Confirm alert recipients
  and who can pause learner access, the AI worker or new payments.
  [Marketing handoff](product/PUBLIC_MARKETING_SITE_HANDOFF.md),
  [Beta operations](operations/BETA_OPERATIONS.md).

### 9. Review, correct and publish content in this order

Review stable batches in parallel across subjects. In `/admin/content`, use the current
packet and protected preview. Earlier Maths inventory was 94 batches, 90 technically
ready and four complete. Refresh readiness before assigning. Check current academic
and editorial decisions separately from publication.

1. [ ] **Protected diagnostics first.** Maths reviewers independently solve all 19
   diagnostic batches and walk both assembled 38-item forms. Check outcome tags, marks,
   alternate answers, balance and isolation. English educators try baseline, endline
   and reserve as complete **43-part, 60-minute** forms. Check **15 vocabulary items
   at roughly one minute each**, banked/open cloze and one narrative plus one factual
   passage per form. Assess answer keys, acceptable alternatives, timing and matched
   difficulty. GAT diagnostics enter this queue when the blueprint and forms are ready.
2. [ ] **First learner journey and foundations.** Review Maths Sec 1 number, fractions,
   percentages and ratio once affected N2/seed questions are settled. Review English
   vocabulary, grammar and cloze on the chosen introductory route. Check lessons,
   examples, questions, hints and feedback together.
3. [ ] **Remaining Maths across both school years.** Review algebra and graphs, then
   geometry and measurement, then statistics and probability. Solve each item first.
   Check accepted and rejected answers, workings, diagrams, chart labels, alt text,
   difficulty and marking. Triage the 45 previously reported warnings against the
   actual items and record which need edits.
4. [ ] **Remaining English and GAT.** English educators check reading/writing,
   passages, examples, prompts, rubric and form dependencies. Triage the 23 previously
   reported English findings. GAT reviewers independently solve every promised item.
   Look for multiple plausible rules, broken distractors, figure/alt-text issues
   and overlap with protected forms. Run timing trials. Verify that lessons, practice,
   hints and tutor material preserve the protected pools.
5. [ ] **Re-review changes and confirm publication.** Reviewers record their own
   academic and editorial decisions on each exact revision. When engineering changes
   an item, inspect the bumped revision and regenerated packet before approving it.
   Academic administrators record publication requests through the supported workflow.
   After release, independently verify the assembled forms, source/import identities
   and the actual learner-visible catalogue. Maintain a weekly scoreboard of reviewed
   current revisions, corrections awaiting re-review and published revisions.
   [Maths reviewer guide](MATH_REVIEWER_GUIDE.md),
   [English review workflow](evidence/ENGLISH_REVIEW_COVERAGE_2026_11_25.md),
   [English diagnostic specification](content/english/ENGLISH_DIAGNOSTIC_60_MINUTE_V2.md),
   [GAT staff inventory](evidence/GAT_ADMINISTRATION_2026_11_27.md).

### 10. Evaluate real model outputs and record the release decisions

- [ ] **English calibrator** reviews two captured outputs per anchor from the real
  essay adapter. Use the existing thresholds for evidence fidelity, agreement,
  repeatability, usefulness, child-appropriate tone, safety, claims, cost and
  latency. Record observations in private storage and import the aggregate through
  `/admin/essay-feedback`. If the candidate changes or fails, evaluate the updated
  configuration before release.
- [ ] **Privacy owner and academic administrator** record the exact privacy and
  safeguarding review and explicit essay release decision. Record and verify
  each learner's current guardian consent before granting that learner access.
  **William** verifies the deployment setting after calibration, privacy review
  and academic release pass. Exercise revocation, suspension and an ineligible account.
- [ ] **Maths educator and William** run the real tutor teaching/safety evaluation for
  the chosen configuration. Check answer-lock behaviour, hints, incorrect or unsafe
  outputs, maths formatting, timeout/limit messaging and the actual latency and costs.
  Record a named escalation path for tutor and essay reports.
  [Calibration gate](content/english/ENGLISH_ESSAY_CALIBRATION_GATE.md),
  [Live essay release workflow](content/english/ENGLISH_ESSAY_LIVE_RELEASE_GATE.md).

### 11. Witness hosted acceptance and recovery

- [ ] **William and named testers** use fresh staging accounts for invitation,
  onboarding, Maths/English diagnostic timing, lessons and checkpoints, GAT
  start/resume/expiry/results, progress, tutor, essay consent/request/failure/retry/report
  and league opt-in/private progress. Exercise refresh, interruption and a second
  device. Verify published revision identities, private-data boundaries and correct
  login/session behaviour. Walk core paths on phone, tablet and desktop with keyboard
  and a real screen reader.
- [ ] **Primary and backup operators** rehearse the preceding hosted database upgrade
  and recovery on an authorised isolated target. Witness restore of database and
  relevant files, access and progress, application rollback, recovery time and data-loss
  window, alert delivery and escalation. Test deletion/export and document relevant
  provider/worker and payment restart or reconciliation steps. Re-run final smoke after
  a candidate change and capture SHA, configuration, results and open issues.
  [Recovery runbook](operations/RECOVERY_ROLLBACK_2026_11_19.md),
  [Release operations](operations/RELEASE_OPERATIONS.md).

### 12. Run founder alpha, then decide and operate the free beta

- [ ] **William and support** observe founder/friendly users on the complete hosted
  scope. Fix and repeat broken journeys. William records a go/no-go with the exact
  candidate, content, consent, support coverage, budget and unresolved issues. Invite
  the agreed free cohort only after required evidence passes.
- [ ] **William, educators and support** log repeat usage, task completion, accessibility,
  learner/parent feedback, incidents and real cost/latency. When the league
  launches in January, witness its first rollover and reconcile XP/rank (not a paid-pilot condition). Review a random 5% of beta essay feedback plus
  every appeal/safety flag, as planned. Count at least 14 meaningful beta days before
  paid access. Shift the paid date if the beta is delayed or required evidence is
  incomplete. [Roadmap release gates](LAUNCH_EXECUTION_ROADMAP_2026_11_16.md#11-gates-measurements-and-release-record).

### 13. Witness payments and finance, then decide the paid pilot

- [ ] **Business owner and finance operator**, in parallel with beta where ready, witness
  sandbox acceptance and separately authorise a controlled real purchase and refund
  before the first family payment. Verify the right learner gets exactly the agreed
  access after trusted confirmation. Check pending, delayed, duplicate, ambiguous,
  expired and refunded payments, measured activation delay, receipt delivery, actual
  fees and payout credited at the bank. Trial supported foreign methods if promised.
  If a manual route was approved, rehearse statement matching and the disclosed
  turnaround. Resolve live exceptions through the named operator.
- [ ] **Finance preparer and reviewer** compare plan/learner totals, refunds, provider
  fees and payouts to source/bank records. Compare estimated AI usage costs with
  supplier invoices and cash paid, with separate totals. Test privacy-limited exports, FX and
  versioned close/reopen. Confirm who owns daily reconciliation and expense evidence.
- [ ] **William and the business owner** sign the paid go/no-go on the exact candidate
  after beta, subject/AI/privacy, trusted collection, finance and support gates pass.
  Confirm offer, cohort size, access/consent and holiday cover. During the pilot,
  review exceptions and actual cost/support load. Prepare a provisional close in
  the first 3–5 business days after month-end and finalise with the accountant.
  Version later corrections. Make a separate evidence-based decision before
  broadening recruitment. [Payment acceptance and finance operations](billing/BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md#10-financial-records-and-monthly-close).

## Remaining technical gaps and execution order

Start each package when its listed inputs are ready. Content review, provider onboarding
and payment onboarding can overlap with engineering. Reserve the final candidate checks
for the reviewed release. The package numbers in parentheses refer to the launch roadmap
or billing plan.

| Order and package | Human input | Engineering remaining and acceptance evidence |
| --- | --- | --- |
| **1. Restore and verify staging (W0)** | Steps 1–2, chosen branch/deploy owner, access and hosting | Reconcile newer integration changes if any, establish a reviewed candidate PR and run GitHub CI. Apply compatible upgrades on a disposable copy first and deploy the agreed staging candidate. Verify Google callbacks, API/web SHA and database schema, draft/reviewer access, cold/warm/idle/concurrent readiness, and monitoring for the planned cohort. Collect fresh exact-candidate reports. |
| **2. Unblock reviews and integrate content release (W1)** | Steps 3 and 9, decisions and reviewer changes | Correct sanctioned diagnostic metadata and legacy seed ownership, resolve assigned warnings/findings, and regenerate current packets. Use one claimed batch per question-content PR, bump revisions, keep source draft through review and validate. Finish subject-level publication/readiness adapters and verify immutable imports. Scope Maths full-mock engineering only if promised. If required, build its protected forms, session, timing, marking/results and review path separately from diagnostics. |
| **3. Connect real GAT (W2)** | Steps 3–4, approved blueprint/provenance, eligibility and review | Reuse revision-pinned persistence, deterministic scoring and staff inventory. Add real content/lesson imports, item and form review/publication, production navigation, eligibility and retake rules, session and progress UI, accessibility and authoritative readiness. Prove reviewed protected forms stay isolated and deadline, resume and repeat submission work on the hosted candidate. |
| **4. Deliver real essay marking and finish tutor acceptance (W3)** | Steps 4–5 before private capture, step 10 before activation | Add the selected network adapter with bounded calls and supervised worker scheduling. Use atomic reservation and enqueue, durable request/status/report, pinned identities, schema and evidence validation, per-user/global caps and exact release/consent checks. Reconcile timed-out or indeterminate provider charges before retrying. Build supportable status, safe errors, alerts and pause/restart controls. Capture private real calibration runs using the approved setup. Wire real feedback after clearance and verify hosted tutor safety, latency and spend. |
| **5. Ship live XP, streaks and leagues (W4)** | Steps 4 and 6, released GAT if its activity qualifies | Configure the approved policy and cohorts, connect verified production completion sources and supervise the outbox worker. Add production learner progress/league routes and privacy-safe opt-in standings. Test rollover, ties, duplicate/late events, opt-out and ledger reconciliation, then support the observed beta rollover. |
| **6. Build billing core and the chosen collection integration (W5, B1–B3)** | Steps 4 and 7, actual selected rail sandbox before adapter | Add production payer–learner verification, server-priced versioned offers, orders and API-enforced entitlements. Connect one trusted rail with checkout/status, verification of transaction/amount/currency, idempotent payment allocation and access grant, replay/reconciliation for missed or uncertain confirmations, expiry/renewal and refund/reversal handling. Add settlement/bank matching and private exceptions. Measure time from trusted confirmation to usable access. Ordinary bank credits use the specifically approved operator process when a feed is unavailable. |
| **7. Build reporting and monthly finance (B4)** | Step 7 definitions and role matrix. Actual invoices, bank and collector samples for acceptance | Extend physical AI-call receipts and cost extraction into production cost facts, price versions, expenses, supplier invoices, currency-aware FX and bank/payout reconciliation. Build registered/active/paying learner and plan metrics, restricted exports, cost and cash reporting, and reproducible versioned close/reopen. Capture charged failures/retries and credits. Test reports against source balances and access permissions. Can start alongside billing core once definitions are agreed. |
| **8. Finish communications and support integrations (W6)** | Steps 4, 7 and 8, approved copy and accounts | Promote the approved landing page and wire the intended invite/register route, verified support contacts and consent-aware messaging. Configure domain authentication and essential email delivery, bounce/retry and duplicate suppression. Test receipts and access notices on the selected rail and surface operational alerts to named owners. |
| **9. Integrate exact candidate and rehearse release (W7, B5)** | Steps 9–11, approved isolated targets and owner availability. Steps 12–13 for live cohort/pilot acceptance | Run clean-candidate CI/browser, populated upgrade, ownership/privacy, load/accessibility, restore and rollback checks. Collect exact SHA, schema/content hashes, model/policy versions and genuine hosted observations for all feature gates. Run the strict restart audit and release-readiness in the intended environment. Keep test identities and fixtures out of live flows. Fix blockers and repeat affected checks before presenting evidence for free or paid go/no-go. |

The aim is one bounded PR per engineering slice with one integration owner and a documented
acceptance result. Track open decisions, current review counts, completed engineering and
external lead times in the weekly CTO checkpoint. Reforecast from accepted work and actual
reviewer throughput. [Launch work-package benchmarks](LAUNCH_EXECUTION_ROADMAP_2026_11_16.md#7-work-package-acceptance-benchmarks-for-claudecodex),
[Billing work packages](billing/BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md#13-execution-packages-owners-and-revised-workload),
[Restart evidence commands](operations/RESTART_EVIDENCE_CHECK_2026_11_26.md).
