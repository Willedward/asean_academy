# NextScholar launch execution roadmap — 16 November 2026

Planning baseline: 16 November 2026, Asia/Singapore. Dates below are in Singapore time unless a product timezone is stated. November/December mean 2026; January onward means 2027.

**24 November planning extension:** [Payments, plans, business reporting and monthly finance
operations](BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md) is the detailed post-finals contract
for automatic plan activation, costs, reporting and reconciliation. **No bank, gateway or
collection channel is selected.** Direct bank integration and third-party collection remain
options; bank transfer can be supported by either. Existing payment estimates are historical
until the expanded work is reconciled with the remaining backlog at restart.

**25 November preparation follow-up:** [English review coverage](ENGLISH_REVIEW_COVERAGE_2026_11_25.md)
closes the 19-item technical catalogue gap. All 382 records can enter supported human review;
source remains draft and no actual approvals were recorded. Apply migration 61 before the
matching API/web. The source/approval/live-provider/hosted release gates remain outstanding.

Follow-up task 2 adds [nonproduction AI usage/cost extraction](AI_USAGE_COST_EXTRACTION_2026_11_25.md):
canonical operational valuations, replayable private exports and explicit evidence gaps.
This is limited B4 groundwork; production billing, supplier invoices, FX, plan profitability
and financial close remain pending. No commercial policy was approved.

Follow-up task 3 [profiles startup/readiness](STARTUP_READINESS_PERFORMANCE_2026_11_25.md)
and coalesces duplicate cold source initialization without reducing per-request checks or
relaxing the five-second probe timeout. The earlier timeout is reproducible in test mode;
the local preview startup path already warms content before traffic. Hosted timing and
capacity acceptance remain post-finals work, with no production defect presumed.

**26 November follow-up task 4:** the [complete configured browser suite](BROWSER_REGRESSION_2026_11_26.md)
passes **27 Chromium journeys**, first run with zero retries/skips, against `ae250c0c` and
fresh synthetic local accounts/database. No product fixes were required. This refreshes
Priority 17's selected-browser evidence; hosted OAuth, production builds, other browsers,
live providers and the remaining release gates retain their existing acceptance requirements.

Follow-up task 5 [tests review/reporting privacy](REVIEW_REPORT_PRIVACY_2026_11_26.md):
database-backed outsider/staff/revocation checks, private-data omission, direct-review API
no-store headers and stronger CSV defenses. Verification passed: 484 API unit tests,
152 PostgreSQL tests, three web proxy checks and 26 operations checks. It assigns no live
finance permissions or human approvals and remains local preparation.

Follow-up task 6 adds the [automated restart/evidence audit](RESTART_EVIDENCE_CHECK_2026_11_26.md)
and CI structural checks. Run its strict mode after selecting the 28 November candidate:
archived browser/startup results are not current proof, and fresh launch observations must
be collected explicitly. It reports missing/stale/mismatched evidence without modifying
history or authorising release. Validation: 66 targeted tests plus web lint/TypeScript pass.

Follow-up task 7 adds [durable AI call receipts](AI_CALL_RECEIPTS_2026_11_26.md), separately
from learner allowance settlement. Each tutor HTTP retry is recorded; essay failure usage survives
release; unknown costs stay explicit. Private exports use per-dispatch evidence instead of adding
it to reservation proxies. Migration 62 is required before this API/worker. Final verification on 27 November
passed 505 API unit tests, 158 database tests, 86 final focused cases and 62 operations checks.
This is further B4 preparation; merchant, invoice, retention, live-provider and hosted acceptance work remains open.

**27 November follow-up task 8:** [GAT administration](GAT_ADMINISTRATION_2026_11_27.md)
connects read-only draft inventory and student activity, and strengthens signed erasure snapshots
against same-count GAT changes. It reuses existing count/cascade coverage, adds no migration or
approval, and leaves learner runtime/publication for the remaining GAT milestones. Local validation
passed 514 API unit tests, 23 affected database cases, 215 web tests, two new Chromium journeys,
lint/types and the production build; exact scope/initial fixture correction is in the report.

**28 November follow-up task 9:** [Synthetic GAT learner flow](GAT_TEST_LEARNER_FLOW_2026_11_28.md)
adds authenticated/rate-limited test-only HTTP and `/gat-test` screens for pinned sessions,
autosave/retry/conflicts, server timing, resume and frozen scores. Exact fixture identity checks
exclude all academic inventory; existing live gates remain closed. CI exercises the two new
journeys alongside existing browser coverage; **all 31 Chromium journeys pass**, as do API/web/
database regression checks and the production build (counts and limits in the report). No migration
or human approval is added. Real GAT
content, production eligibility, publication and hosted acceptance still gate W2; this completes
its synthetic runtime rehearsal rather than the production subject milestone.

**28 November follow-up task 10:** Private XP and streaks, league opt-in and current weekly
standings now run in a synthetic local learner preview. The PostgreSQL integration test
connects verified Maths and English completion delivery to the learner API. Real policy,
consent and hosted checks remain part of W4. [Engagement test learner flow](ENGAGEMENT_TEST_LEARNER_FLOW_2026_11_28.md).

**29 November follow-up task 11.** The signed test learner can request simulated marking after
self-review, reopen the essay and retry a failed attempt. The database and browser checks cover
interruption and duplicate requests. Live essay marking remains a launch dependency.
[Essay job orchestration and recovery](ESSAY_JOB_ORCHESTRATION_2026_11_29.md).

Evidence: [Repository reconciliation and delivery audit](REPOSITORY_RECONCILIATION_AUDIT_2026_11_16.md). Source baseline is reconciliation commit `2897e8e2`, which preserves local handover commit `5feff105` and merges GitHub integration `3e6bbade`. This document is a proposed execution contract, not a release approval.

## 1. Decisions and planning recommendation

William confirmed:

- Pause general feature execution through 27 November; resume on 28 November after university finals. William separately authorised preparation priorities 1–17. These are locally complete within their documented scopes: reconciliation/packets/status, upgrade/readiness checks, learner recovery, GAT/engagement/fake-worker/fake-payment foundations, consolidation, security, verified completion delivery, local journeys/player fixes, direct database/API observations, recovery/rollback tooling and targeted accessibility/navigation improvements. Backend foundations remain distinct from connected learner UI and hosted release acceptance. See [consolidation](CONSOLIDATION_REVIEW_2026_11_17.md), [security](SECURITY_OWNERSHIP_REVIEW_2026_11_17.md), [completion delivery](ENGAGEMENT_COMPLETION_DELIVERY.md), [local journeys](LOCAL_FOUNDATION_JOURNEYS_2026_11_18.md), [readiness adapters](AUTHORITATIVE_LAUNCH_READINESS_2026_11_18.md), [recovery/rollback](RECOVERY_ROLLBACK_2026_11_19.md) and the requested [post-finals human checklist](HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md).
- CTO availability after the pause: 30–40 hours/week. Alvaro and reviewers are part-time; their exact committed hours are not yet known.
- Development resources: one Claude Max subscription, multiple ChatGPT Plus accounts with Codex access, and multiple Claude Pro accounts. Plan for several independent AI work sessions; the exact available seats/limits are checked at restart. This is a development-capacity assumption, not extra human reviewer hours.
- Target an invited free beta at the end of December, followed by a small paid pilot in early January.
- Mathematics, English, GAT, leagues and automated essay marking are all required. They are not optional deferrals in this plan.
- Start with Indonesia and an Indonesian collecting business/bank account. Keep a practical route for Malaysian/Vietnamese cardholders, without assuming a second payment provider is necessary.

The screenshot's sequence—finish content in December, build payments and leagues at the end of December, beta in January, public deployment in February—has the right broad activities but misses dependencies. In the clarified, earlier schedule, payment onboarding, GAT, league architecture and essay-provider calibration must start on 28 November alongside review. They cannot all wait until content review ends.

**Recommendation, updated for the subscription pool:** retain the full requested scope and organise delivery around several supervised AI implementation lanes, with William coordinating integration. A second human engineer is useful but is not an automatic prerequisite for this arrangement. End-December beta / early-January paid pilot remains the accelerated target; it becomes more plausible on the coding side if the lanes deliver accepted, tested changes quickly. Human review capacity, calibration, merchant activation and hosted acceptance still determine the actual date. Validate throughput in the first post-finals week before promoting the target to a commitment.

The working date options are:

| Route | Free invited beta | Small paid pilot | Conditions |
| --- | --- | --- | --- |
| Requested accelerated route | 23 December–5 January | 6–10 January | Features/content ready by 18 December; alpha/friendly tests 19–22 December; proven parallel AI delivery plus sufficient human review; 14 days of meaningful beta evidence |
| If beta starts 26–28 December | Through at least 9–11 January | 11–17 January at earliest | Preserve the observation period; do not compress it to keep a sales date |
| Working window to test with the AI pool | Late December–early January | 11–24 January | Planning hypothesis, not a measured forecast: bounded lanes, manageable CTO integration load, prompt review/external setup; confirm or replace on 6 December |
| Limited/serial AI fallback reservation | 1–14 February | 15 February–7 March | Earlier conservative scenario if accepted throughput remains close to one serial implementation lane; not the default solely because there is one CTO |
| Adverse capacity/complexity case | Later in February or March | March/April | Integration/review bottleneck, slow academic review, GAT scope expansion, failed calibration or external activation delay |

These are planning windows, not probability estimates. Account availability alone does not establish a speed multiplier. The fallback reservation is not a promise that the upper effort estimate fits by February; section 4 gives the wider range and the measurement needed to replace it. No subject or required feature is removed in the fallback route. Broad public acquisition follows the paid pilot; an invited paid pilot does not require unrestricted public signup.

## 2. Calibrated starting point

| Workstream | Already accomplished | What must still become real |
| --- | --- | --- |
| Maths | Two courses, 19 groups, 87 lessons, 1,976 learning questions + 76 diagnostic questions; original chart backlog resolved; all 19 diagnostic reviewer packets exported | Human review, corrections and publication; diagnostic metadata/decisions; warning triage |
| English | 51 lessons, 214 question records / 882 parts, 78 passages, 25 forms, 13 essay prompts; 60-minute diagnostic with 15 vocabulary parts; objective runtime/mocks | Human review/publication, 23 known quality findings, vocabulary/form calibration, live essay integration and evidence |
| Core platform | Auth/invitations, two-course learning, practice, retry scheduling, checkpoints, progress, reporting, review admin and migrations | Real hosted end-to-end acceptance, stable learner hosting, access/error UX, release operations |
| Tutor | Provider integration, quota/usage controls, deployment settings and review tooling | Current provider safety/teaching evidence, paid data-processing setup, hosted acceptance and budget |
| GAT | Draft-only source schema/importer, additive database migration and tested revision-pinned assessment repository, alongside design/demo references | Approved blueprint, original bank/lessons/assets, HTTP/access integration, learner flow, admin review/publication and release evidence |
| Leagues | Server-only versioned policy/XP ledger, streaks, opt-in pseudonymous league repository and verified Maths/English completion outbox/delivery, plus preview screens | Approved reward/calendar/access rules, non-preview GAT completion adapter, learner/admin API/UI integration, worker rollout and hosted reconciliation/rollover evidence |
| Automated essay marking | Drafts/submissions, fixture queue, provider-candidate validation/allowances, bounded fake-provider queue worker with leases/recovery, offline calibration and release/consent controls | Actual network adapter, supervised live dispatch/reconciliation and learner request/status flow; 12–16 scored anchors × 2 captured runs; evidence and activation |
| Payments and finance | Priority 10: isolated fake orders/events/test grants and replay/reconciliation tests; existing tutor/essay usage valuations; detailed 24 Nov implementation plan | Choose bank/gateway route, production payer/order/access contracts, trusted confirmation, refunds/settlement/bank reconciliation, plan/customer dashboard, expenses/FX/cost attribution and monthly-close exports |
| Marketing/support | Components and route handoff | Approved copy, honest feature claims, live support links/ownership, email delivery and access conversion |

Do not use one overall completion percentage: an authored question, an approved question and a published learner revision are different states. No Maths learning question is published in the inspected source. Four N2 batch approvals do not remove the remaining review workload. GAT and league designs are not backend completion.

## 3. Release scope that is small enough to estimate

This keeps every feature William required while limiting the first version of each. Quantities not explicitly confirmed by William are proposals to freeze at M0.

| Area | Proposed beta/paid-pilot contract | Excluded from this first implementation |
| --- | --- | --- |
| Audience | Invited Indonesia-focused Sec 3-entry applicants, using Sec 1–2 learning content; 10–15 beta learners, expand to 30 only after stable operation; first paid cohort 5–10 families | Multiple scholarship curricula, separate country-specific syllabi, unlimited public signup |
| Maths | Existing two-course catalogue and matched 38-question diagnostics; reviewed learning/practice/retry/checkpoint paths | Re-authoring the catalogue; treating sample full-mock UI as an implemented exam |
| English | Existing reviewed route chosen at M0; diagnostic 43 parts/60 minutes; protected forms and writing journey. Budget below conservatively inventories all 51 lessons/214 records | New English curriculum redesign or changing the already-agreed diagnostic back to 90 minutes |
| GAT | **Sizing proposal:** 120 original items: 60 practice, 30 baseline, 30 matched endline; 8 short strategy lessons; an educator-approved mix of reasoning families; server-owned sessions/results and progress | Claiming an official GAT specification, licensed test equivalence, psychometric norms or a full commercial puzzle library |
| GAT timed work | Blueprint sets timing after reviewer trials. The proposed 30-item forms must be labelled pilot diagnostics, not a replica of a 60-item official paper | Inventing official timing/coverage from a preview card |
| League | One opt-in weekly cohort league; durable XP for qualifying learning activities, weekly reset, stable tie rule, privacy-safe display name; personal progress still available if opted out | Divisions, promotion/relegation, prizes, cash/credit rewards, referrals, seasonal inventory or complex anti-cheat systems |
| Streak | If retained in the learner UI, a simple server-owned daily qualifying-activity record, explicit timezone/cutoff and idempotent update; otherwise do not display a fictional streak | Complex freezes, purchasable protection or extensive badge economies |
| Essay marking | Real automated criterion feedback and a bounded preparation estimate under the existing instructional rubric, pinned to the exact essay/prompt/rubric; visible AI label; appeal route and allowance | Official-score predictions, scholarship selection probabilities, automatic admission claims or unlimited feedback |
| Maths tutor | Existing Gemini-only pilot with the authored answer-lock boundary and cost controls | Premium/hybrid routing expansion or switching providers during the measurement window |
| Payments | One selected collection integration (direct bank or gateway, undecided), IDR, one one-off pilot pass with explicit access dates/quotas/refund rules; domestic methods and foreign cards only if supported/activated | Auto-renewal, instalments, complex proration, multi-currency checkout, two simultaneous integrations; manual-only fallback requires a separate disclosed business decision |
| Business reporting | Registered/purchasing/active learner and plan statistics, payment/refund/payout status, tutor/essay cost facts, expense register, currency-aware IDR reports, reconciliation and versioned close/export | Full ERP/payroll/tax filing, arbitrary financial approval automation, labelling cash collections as profit |
| Communication | Working support WhatsApp link and support inbox; essential access/payment messages; consent records for any guardian delivery | Full WhatsApp Business automation, bulk campaigns and a parent portal |

A separate production Maths full-mock engine is not established by the audit. If full Maths mocks are a paid promise, add a protected form/session/result work package and approximately 16–28 focused engineering hours plus academic form review; recalculate the dates. Confirm this at M0, rather than discovering the gap during beta.

The existing Maths release gate expects the complete catalogue, at least 1,900 learning questions and published revisions. A smaller topic slice would require a deliberate product/release-contract change; this plan does not silently lower that gate. Similarly, choosing an English route cannot expose unapproved content outside it.

## 4. Capacity and effort model

These are initial AI-assisted engineering estimates based on the existing code, not external benchmarks or promises. They include integration and targeted tests, but not academic review, account approval or all unforeseen rework. They were already AI-assisted before the larger subscription pool was confirmed. Retain them as the original work-package allowance; do not interpret them as measured hands-on CTO hours or divide them by the number of accounts. Re-estimate the human/agent split after the first real vertical slice.

The following table/totals are the **16 November historical baseline**, not current remaining
hours for the expanded scope. The 24 November billing/finance plan proposes **92–166 focused
engineering hours** across B0–B5 for one automated route and minimal reporting/close operations.
It overlaps W5 and parts of W3/W6/W7 and includes newly explicit finance work: do not add it
wholesale to these totals. Reconcile completed work, dependencies and overlaps on 28–30 Nov;
publish a combined remaining-work forecast on 6 Dec. Direct-bank integration is contingent
on actual bank/API requirements and may need a different estimate.

| ID | Engineering package | Focused hours | Main dependencies |
| --- | --- | ---: | --- |
| W0 | Reconciled local baseline complete; restore hosted acceptance, release/configuration decisions and basic operational setup | 12–20 originally; re-estimate remainder at restart | Access to hosting/admin configuration |
| W1 | Six packets, sanctioned metadata/seed correction paths, release evidence across subjects and content/publication integration | 18–30 | Academic decisions; review results |
| W2 | Proposed GAT subject: schema, deterministic sessions/scoring, persistence, admin/release, progress and learner slice | 45–75 | Approved GAT blueprint and content owner |
| W3 | Live essay adapter/runner/request journey, quotas/recovery, evaluator integration and release rehearsal | 28–48 | Provider terms/key, English educator, consent process |
| W4 | XP ledger, qualifying events, simple streak if shown, opt-in weekly league, ranking and UI | 28–44 | Event policy; identity/progress contracts |
| W5 | Merchant/gateway integration, orders, signed notifications, entitlements, refunds/reconciliation and checkout | 38–64 | Activated merchant/channels; price/access policy |
| W6 | Marketing promotion, support/contact, essential email, guardian/payer linking and conversion checks | 14–24 | Domain, copy, mail provider and named support owner |
| W7 | Full candidate integration, security/accessibility/restore/upgrade checks, beta fixes and pilot rehearsal | 24–40 | All prior packages; stable candidate/content |
| **Total** | **All requested features** | **207–345** | Excludes separate Maths full mocks if promised |
| **Planning envelope** | **Add 25% integration/rework reserve** | **259–431** | External waits remain separate |

Before a free beta, the complete paid-checkout package can be unfinished, but its design/onboarding should already be underway. The rough free-beta engineering envelope excluding W5 is 211–351 hours including reserve. Work inside shared packages does not make that a precise critical-path estimate.

Reserve roughly 8–12 of the CTO's 30–40 weekly hours for product decisions, coordinating educators, support and administration. That leaves approximately **22–28 hours/week for directing, inspecting, integrating and testing engineering work**. Keep that range conservative rather than assuming 40 uninterrupted coding hours. If all work-package effort consumed those hours serially, the earlier reference calculation would be:

- 211–351 hours to the free-beta candidate is roughly **8–16 working weeks** from 28 November, before external delays and subject review constraints;
- 259–431 hours through paid-pilot readiness is roughly **10–20 working weeks**;
- these are serial reference bounds, not a fresh forecast for supervised parallel AI execution. Agent runtime and CTO attention must be tracked separately.

The accelerated route needs delivery comparable to roughly **55–75 hours/week of the original work-package allowance**. This is a throughput target, not 55–75 human hours that a second engineer must supply. The subscription pool may allow William to obtain that accepted output through supervised AI lanes. Test that premise against merged, verified changes and integration effort; do not assign “engineer-equivalent hours” to an idle or unfinished agent session.

### Managed parallel AI scenario

Use the supplied resources as a proposed operating arrangement, without assuming unlimited usage or a specific Claude Max tier:

| Lane | Suggested resource | Responsibility and boundary |
| --- | --- | --- |
| Coordinator | William with one persistent Claude Max or Codex coordination session | Freeze contracts, maintain task/file ownership and decisions, inspect evidence, serialize merges and releases |
| Builder A | One available Codex Plus or Claude Pro session | W2 GAT vertical slice after blueprint/contracts freeze; one branch/worktree |
| Builder B | A separate available implementation session | W3 live essay adapter/journey, then the next independent bounded package |
| Builder C | A separate available implementation session | W4 XP/league; take W5 payments after the shared entitlement/identity/migration contracts are agreed |
| Independent AI reviewer | A separate session, preferably from the other model family | Inspect diff, edge cases, access boundaries and test sufficiency; report findings rather than merging or issuing academic approvals |
| Human domain reviewers | Existing educators/reviewers | Academic/editorial decisions, private calibration observations and safeguarding; AI can prepare evidence but cannot supply these approvals |

Start with **two concurrent builders** on 28 November. Expand to **three builders plus one AI reviewer** after two bounded PRs have been integrated without an ownership/contract clash. These are workflow limits to test, not a quota guarantee or an instruction to start agents during the finals pause. The exact account count need not equal the number of simultaneous writers.

Each builder gets an isolated worktree, branch, local ports and disposable test database. Worktrees isolate files; they do not isolate shared databases, cloud resources or migration numbering. One owner serializes migrations, shared API contracts, dependency/lockfile updates and generated OpenAPI/fixture integration. Feature builders may prepare proposals for those seams, but must not make incompatible changes independently. Content work still follows one claimed batch per PR.

A task brief contains the baseline SHA, issue, allowed files/interfaces, acceptance examples, tests, exclusions and stop condition. Each handoff contains the resulting commit, changed interfaces/migrations, actual check results, limitations and next action. Prefer independent delivery followed by a different session's review over two agents solving the same task without coordination.

Measure **CTO minutes per accepted change, escaped defects, merge/rework time and critical-path completion**, as well as usage interruptions. Count neither generated lines nor opened PRs as delivered capacity. If more than two changes wait for integration, or reviews consume the planned CTO engineering block, reduce active writers and clear the queue before starting another feature.

For sensitivity only, the table below applies a hypothetical improvement in accepted output per CTO engineering hour to the original allowance. These are not measured multipliers or published vendor claims; the original allowance already assumed AI assistance, so even 1.5× is an additional gain that must be demonstrated.

| Accepted output versus the original allowance | Free-beta technical work, 22–28 CTO hours/week | Paid-pilot technical work, same CTO budget |
| --- | --- | --- |
| 1×: little extra benefit from parallel sessions | About 8–16 weeks | About 10–20 weeks |
| 1.5×: useful bounded parallel delivery | About 6–11 weeks | About 7–14 weeks |
| 2×: strong execution with low integration rework | About 4–8 weeks | About 5–10 weeks |

These workload calculations do not remove the minimum beta observation period, academic decisions or external wait times. Overlap paid implementation with the free beta where independent; the paid date must still be at least 14 meaningful beta days later. By 6 December, replace this sensitivity table with an estimate based on completed representative packages. End-December/early-January requires performance near the fast end and sufficiently fast human review.

OpenAI's official documentation confirms Codex access in Plus, task/model-dependent usage limits and worktrees for parallel chats. Use the actual usage dashboard when assigning work; do not budget fixed daily agent hours from the subscription label. Claude Max/Pro availability is William's supplied assumption here; no exact Anthropic quotas or tier multiplier is assumed. [Official OpenAI pricing and usage documentation](https://learn.chatgpt.com/docs/pricing), [worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees).

Keep development-subscription spending separate from production provider/API spending, hosting and payment fees. Student-facing tutor/essay calls need their own authorised provider configuration, data-processing terms and operating budget; developer logins are not the application backend's credential strategy. API-key Codex usage follows API pricing. [Official OpenAI pricing documentation](https://learn.chatgpt.com/docs/pricing).

### Human review is a separate capacity budget

| Review queue | Starting quantity | Initial person-hour allowance |
| --- | --- | ---: |
| Maths academic/editorial, lessons, forms and corrections | 1,948 questions without earlier N2 source approval; 84 not-yet-reviewed lessons; course/form decisions; possible N2 reopening | 200–350 |
| English content/editorial and form equivalence | 214 grouped question records / 882 parts, 78 passages, 51 lessons, forms/prompts/rubric | 60–100 |
| Essay calibration and release observations | 12–16 anchors scored once; 24–32 captured outputs reviewed; privacy/safeguarding decisions | 16–28 |
| Proposed GAT authoring/review | Blueprint, 120 items, 8 lessons, protected forms, ambiguity and diagram checks | 30–50 |
| **Total initial review/content envelope** | Before major redesign | **306–528** |

Maths estimate rationale: independent solving at roughly 3–5 minutes/item, a separate editorial pass, lesson review and 20–30% correction/re-review allowance. These are assumptions; harder geometry can take longer. English groups contain multiple parts, so counting only 214 records understates effort. The GAT allowance assumes original drafting is assisted and the reviewer still solves every item.

End-December readiness therefore needs roughly **80–110 combined reviewer/content hours/week** over the main review period, with the upper workload requiring more time. One or two loosely available part-time reviewers will not cover it. Create a roster with academic and editorial coverage per subject; the same person may hold allowed roles, but the workflow must record both decisions. Reopening N2 adds review work and must be an explicit founder decision.

On 28 November–2 December, time two representative 26-question Maths batches, a four-item diagnostic batch, two English groups and two lessons. Use observed minutes, correction rate and reviewer availability to replace these assumptions. A queue of unresolved corrections counts against capacity, even when the first pass is complete.

## 5. Ownership and working rules

| Owner | Accountability |
| --- | --- |
| William / CTO | Scope, staffing/budget, integration/release, cloud and identity setup, security boundaries, evidence and go/no-go |
| AI implementation lanes, supervised by William; other human owners if available | One bounded work package per branch/worktree; code, migrations, targeted tests, reviewable PR and accurate handoff; coordinator owns shared seams |
| Maths academic reviewer + editorial owner | Independent solving, scope/difficulty, checker/diagram review, current-fingerprint decisions |
| English educator + editorial owner | Known quality issues, vocabulary/form equivalence, prompt/rubric quality, anchor scoring and feedback observations |
| GAT content/review owner — not yet assigned | Blueprint validity, original items, unique answers, matched forms and no unsupported official-format claims |
| Alvaro / business owner — confirm assignment | Merchant/entity/bank activation, rights-cleared reference materials, approved marketing, beta recruitment, webinar decision |
| Primary support/incident owner + backup | Access/payment issues, child safeguarding escalation, provider suspension, holiday coverage and recovery |

General feature execution remains paused during finals. William authorised the bounded P0 baseline reconciliation, diagnostic packet export, handoff refresh and populated-database upgrade/import tests; those tasks are complete locally. Leave feature agents, provider jobs, deploys and recruitment campaigns inactive until 28 November unless William separately changes that instruction.

When implementation resumes, parallelise independent ownership lanes, not Git state. Use isolated worktrees from the same agreed integration SHA. One coordinator owns merges. Content remains one claimed batch per PR, on the required exact branch. Release a claim only after its content change lands. Keep authored changes draft, bump revisions, regenerate packets and leave approvals to humans.

Do not relax ownership checks merely to land a convenient metadata update. The 19-batch diagnostic plan checksum problem needs an explicit narrow policy/PR decision at M0, with proof that the exception covers shared metadata only, or a redesigned fingerprint contract with tests. Never fabricate review, calibration, privacy, consent or release evidence.

## 6. Accelerated calendar and milestones

This table describes the requested route. It is a benchmark for detecting a slip early, not a commitment that the current roster can deliver it. Content review, engineering and external setup run concurrently after M0.

| Window | Milestone | Engineering and operations | Academic/business lane | Exit evidence / decision |
| --- | --- | --- | --- | --- |
| 16–27 Nov | P0: finals pause | Preserve local work and reports; baseline reconciliation, six diagnostic packet exports and this handoff refresh completed by explicit authorization | No reviewer/marketing work assumed | Integrated local baseline at `2897e8e2`; six packets exported; current restart instructions available |
| 28–30 Nov | M0: verify and freeze | Refresh Git/hosted status; size remaining subject work; B0 bank/gateway capability and billing contract spike; identify migration/integration ownership | Name reviewers; decide content issues; confirm entity and bank, compare collection routes, freeze offer/access/refund/payer policies and finance owner; no vendor presumed selected | Baseline, roster, actual route feasibility, decision register and capacity/overlap reconciliation; unresolved decisions tracked |
| 1–6 Dec | M1: establish throughput and unblock release | Progress mandatory GAT/essay/league lanes; B1 provider-independent order/access core and initial cost/expense capture; onboarding in parallel | Timed subject reviews, authorised references and private calibration anchors; bank/merchant applications, fee/FX/recognition/metric decisions | Stable staging and measured throughput; actual bank/provider sandbox access and revised combined remaining-work/date forecast by 6 Dec |
| 7–13 Dec | M2: prove vertical slices | Persisted GAT and controlled live essay; XP replay; B2 selected-rail confirmation/access and pending UI; basic plan/sales/cost reporting; begin refund/reconciliation | Review throughput and corrections measured; educator observes captured essays; business tester checks payer/learner purchase and exception cases | Fresh-account demonstrations; missing GAT/essay or reliable payment rail makes relevant launch target at risk |
| 14–18 Dec | M3: feature/content freeze | Complete mandatory subject/league integration; B3 refunds/settlement/bank matching and minimum B4 dashboard/expense/export/close; security/recovery | Final reviews/publication and calibration/privacy; approve customer/support/refund and accounting policies | Current release gates and reliable reports; no unresolved blocking failures or unapproved payment fallback |
| 19–20 Dec | M4a: founder alpha | 1–2 fresh accounts, authenticated journeys, second device/interruption, provider failure/retry, restore/rollback; B5 selected-rail acceptance | Review output/alt text/support; separately authorise any real purchase/refund; inspect actual payout/bank evidence when available | Exact-SHA evidence and zero blockers; do not claim settlement verification before actual payout arrives |
| 21–22 Dec | M4b: friendly users | 3–5 observed users; fix onboarding and persistence blockers; final accessibility and cost checks | Verify guardian process and genuine usability; schedule support cover | Go/no-go on 22 Dec; do not invite cohort if blocked |
| 23 Dec–5 Jan | M5: invited free beta | 10–15 learners; all three subjects, league and real essay feedback; capture actual production costs, daily ops and witnessed reset | Structured feedback/essay audit; inspect costs and prepare provisional December expense/close when invoices/statements arrive | 14 meaningful beta days and functioning support/cost evidence; incomplete costs remain flagged |
| 6–10 Jan | M6: small paid pilot | Invite 5–10 families; verify paid orders, entitlements, actual settlement and refund readiness | Honest pricing/access terms; payer/learner mapping; contact every failed onboarding/payment | Paid go/no-go, no critical beta incidents; continue free beta if any mandatory gate fails |
| 11–31 Jan | M7: stabilise and expand carefully | Resolve beta/pilot findings; strengthen observability/abuse/cost controls; avoid unrelated product expansion | Continue content moderation and essay audit; interview parents; evaluate GAT usefulness | Decide whether cohort can grow; calibrate prices/support load from evidence |
| 1–14 Feb | M8: broader-release decision | Rehearse production candidate and restore again; open signup only if separately accepted | Match marketing promises to actual availability; recheck official application information | Broader release only after paid-pilot evidence, not because a calendar date arrived |

```mermaid
flowchart TD
    A[28–30 Nov: integrated baseline, scope, owners] --> B[Published Maths and English candidate]
    A --> C[Reviewed GAT plus persistent learner journey]
    A --> D[Live essay adapter plus calibration and consent]
    A --> E[XP events plus opt-in weekly league]
    A --> F[Stable hosting, identity, backup and support]
    A --> G[Merchant activation plus billing and entitlements]
    B --> H[Founder alpha and friendly users]
    C --> H
    D --> H
    E --> H
    F --> H
    H --> I[14-day invited free beta]
    I --> J[Small paid-pilot go/no-go]
    G --> J
    J --> K[Broader-release decision]
```

### Automatic reforecast rules

- **30 November:** absent GAT reviewer, English calibrator, sufficient Maths hours or a functioning isolated AI-lane/integration arrangement means the accelerated route has no capacity basis. A second human engineer is not automatically required, but unmeasured account count does not prove delivery capacity. Publish the gap and the reforecast checkpoint.
- **6 December:** use timed review throughput and the completed technical slices to calculate the remaining hours. Less than the required weekly burn rate means move the date; do not count “assigned” as complete.
- **13 December:** no persisted GAT slice, no actual essay provider candidate, or unknown merchant eligibility prevents treating the January paid target as green.
- **18 December:** any unapproved promised content, missing guardian process, unsafe provider output or failing release evidence blocks the free cohort. Do not enable drafts for real learners to save the date.
- **22 December:** founder/friendly-user blockers must be fixed and retested. Holiday coverage must exist. If beta starts later, move the paid date by at least the same amount.
- **Paid release:** retain at least 14 meaningful beta days and a witnessed league rollover. A quiet holiday cohort without repeat use does not supply that evidence.

## 7. Work-package acceptance benchmarks for Claude/Codex

Each package needs an issue/owner, dependencies, exact baseline SHA, scope, estimated hours, acceptance evidence and rollback/disable path. A closed PR or passing unit test alone does not satisfy the milestone.

### W0 — Reconciled baseline and functioning hosted environment

- The local handover `5feff105` and integration `3e6bbade` are reconciled on `audit/reconcile-2026-11-16` at `2897e8e2`; the current handoff, audit and roadmap now record that state. Fetch again at restart and merge only if integration has advanced.
- The 9 November chart request/handoff is no longer the active queue. `CURRENT_PROJECT_HANDOFF.md` was refreshed on 16 November with current scope, readiness counts, remaining decisions and evidence links.
- Diagnose the current API timeout through logs/database/schema/readiness; verify web and API release identities and a real private-window Google invitation flow. Fresh invite, wrong email, revoked invite, sign-out and resume must behave correctly.
- Select a stable paid hosting tier before inviting learners, configure exact production-domain/OAuth callbacks, check mail links and keep review draft access isolated from learners.
- Protect the shared release branches where supported. Resolve the integration-versus-`main` deploy contract with a reviewed integration promotion or a deliberate workflow change; do not force-push `main`.
- Put credentials into the appropriate secret stores, not Git or these documents. Verify alert delivery, owners, cost ceilings and an actual restore/rollback path.

### W1 — Review plumbing, metadata and publication

- All six previously missing diagnostic reviewer packets are now exported; readiness including diagnostics must remain free of unexplained blockers before assignment.
- Resolve B13/E13/B28/E27/E28 metadata through the sanctioned 19-manifest path. Keep forms matched and baseline/endline isolated from all learning pools.
- Decide N2 reopening before reviewers work on dependent material. Resolve legacy N1 seed ownership/alt text and the `n5-l1-515` intent. Do not assume a historical approval covers changed content.
- Triage the 45 Maths warnings and the 23 English baseline findings with actual examples and outcomes. Preserve harmless historical evidence while distinguishing accepted false positives from defects.
- Extend/orchestrate release evidence so the exact candidate covers Maths, the selected English route, GAT, live essay evidence, league policy and, for payment launch, entitlements. Retain existing fail-closed Maths constraints.
- Priority 6 handles locked lesson starts and failed practice starts, makes diagnostic recommendations prerequisite-aware in their wording, and provides manual recovery for unexpected page errors. Verify the real hosted sign-in, diagnostic-to-lesson and recovery journeys at restart; local tests do not establish hosted behaviour.
- Priority 5 generates read-only JSON/Markdown planning reports for free beta and paid pilot in CI. Priority 15 adds opt-in database/API observations, exact candidate/freshness checks and a synthetic-database CI artifact. See [cross-subject readiness reporting](CROSS_SUBJECT_LAUNCH_READINESS.md). Human decisions, remaining subject/provider adapters and hosted/operational acceptance remain W1 work; a report artifact is not deployment approval. Follow-up preparation task 1 (25 Nov) closes the 19-item English technical review gap, adding dependency-aware prompt/rubric/assessment review. Actual academic/editorial decisions and publication remain pending.
- Verify source/content hashes, current human decisions and publication in staging. Use the existing lifecycle; do not bulk stamp approvals/statuses from a script.

### W2 — GAT production subject

- Priority 7 completes the schema/persistence/assessment foundation locally: draft-only MCQ contracts, transactional revisioned imports, protected pools, resumable sessions, autosave/conflicts, server deadlines and deterministic scores. See [GAT foundation](GAT_ASSESSMENT_FOUNDATION.md). It has no registered learner route; do not count this as the complete W2 vertical slice or reduce the estimate without sizing the remaining work.
- Agree an educator-reviewed blueprint and clearly labelled pilot scope. Use original or licensed items with recorded provenance; pin content revisions and protected/learning roles.
- Give GAT its own valid subject identity. Reuse assessment patterns where they fit without forcing GAT into Mathematics-specific outcome namespaces or pretending it is an English question.
- Support authorised start/resume, server-pinned item order, autosave, deterministic scoring, completion/result, ownership checks and progress. Test refresh, second device, duplicate submission and expired/interrupted session behaviour.
- Keep baseline/endline items out of practice and hints/tutor exposure. Review ambiguity, alternative rules in pattern puzzles, diagram alt text and answer leaks.
- Integrate learner navigation, admin review/import/publication and release checks. An original item generator still needs independent human solving.
- Acceptance: the agreed inventory is reviewed/published, a fresh learner completes the GAT journey and returns to the correct progress state, and another learner cannot access the session or protected answers.

### W3 — Real automated essay marking

- Priority 9 now exercises the provider-candidate queue with a bounded, zero-network fake worker, atomic validation/allowance completion, lease recovery and privacy-safe errors. See [offline essay worker](ESSAY_FAKE_WORKER.md). Fake outputs are hidden from learner reports and do not count as live delivery or calibration evidence. Supervised live dispatch, real-provider accounting/timeouts, access/release checks and the learner journey remain.
- Implement the actual provider adapter and bounded runner using the existing provider protocol and durable attempt repository. Wire a learner-authorised request/status/report journey; the current fixture endpoint must not masquerade as live feedback.
- Pin essay, prompt, rubric, model and policy identity. Validate schema, complete criterion coverage and exact evidence spans before exposing output.
- Handle timeouts, provider failures, malformed output, abandoned jobs and duplicate requests without double charging or repeated feedback consumption. Expose recoverable status and a support/request ID; keep essays out of logs/analytics.
- Capture two real candidate outputs for each of 12–16 private educator-scored anchors, using an approved budget. Raw essays/outputs stay outside Git. Include the policy's weak/strong, off-topic, memorised, very short, error-heavy and injection cases.
- Meet the existing fixed thresholds: 100% schema/evidence fidelity; at least 90% criterion bands within one educator band; run-to-run movement at most one band; at least 90% useful outputs; age-appropriate tone and required-case recognition; zero unsafe/official-score claims; cost at most SGD 1 per run; p95 at most 20 seconds.
- Complete the exact current privacy/safeguarding review, explicit academic-admin release, deployment enablement and unexpired guardian consent. A passing calibration report alone is not activation.
- Acceptance: eligible learner receives real, pinned, validated feedback; ineligible/no-consent/suspended states stay blocked; invalid provider output never appears as successful marking; the 5% beta human-audit process and appeal owner are operational.

### W4 — League and basic streak

- Priority 8 supplies the server-side policy/ledger/streak/league foundation. Priority 13 adds verified Maths/English completion adapters, transactional outbox capture, atomic XP/receipt delivery and bounded reconciliation/retries. Migration 60 enables no account or worker; GAT previews and protected diagnostics/mocks earn no XP. See [engagement foundation](ENGAGEMENT_FOUNDATION.md) and [completion delivery](ENGAGEMENT_COMPLETION_DELIVERY.md). Production reward policy, worker rollout, GAT publication/runtime, W4 acceptance and UI delivery remain outstanding.
- Freeze eligible learning actions and XP amounts. Prefer completion/consistent practice over answer speed; no repeated XP from request replay, refresh, hint spam or submitting the same activity twice. Protected assessment design must not incentivise answer farming.
- Store append-only XP events with a unique learner/source/action identity and derive totals from them. Correct an error with a compensating event, not silent history edits.
- Define one pilot week boundary (proposed: Monday 00:00 Asia/Jakarta), UTC storage, tie handling, late events, excluded/revoked accounts and a reproducible reset. Do not let changing a device timezone earn extra daily rewards.
- Default public ranking to off until the learner opts in. Use moderated display names/pseudonyms and no school, email or full-name disclosure. Opting out must actually remove the public row and preserve private progress.
- Replace preview samples with owned API data. Test reset/late event/concurrent completion/opt-out with a controlled clock, then witness a real beta rollover.
- Acceptance: ledger totals reconcile with displayed XP, replay earns zero extra, ranking is deterministic, privacy settings work and no fixture rank is shown as real.

### W5 — Payment and paid access

- The detailed [billing and finance plan](BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md)
  defines B0–B5 business decisions, data model, state machines, APIs/jobs, tests, reporting,
  cost/FX treatment and monthly close. Work starts after 28 November; the bank/agency route
  remains undecided. Select one trusted direct-bank or gateway integration on actual evidence.
- Automatic activation requires authoritative confirmed payment/credit, verified payer–learner
  linkage, server-priced immutable offers, atomic payment/allocation/access and independently
  satisfied academic/privacy/AI gates. Ordinary transfers without a trusted bank feed are an
  explicitly manual-assisted lane, never automatic screenshot verification.
- Add plan/customer statistics, cost and expense capture, settlement/bank reconciliation,
  private finance capabilities, CSV exports and a versioned monthly close before paid-pilot
  acceptance. Operational micro-SGD cost valuations, supplier invoices, IDR conversions and
  cash payments remain separate quantities. Human/accountant approval sets policy.

- Priority 10 now supplies an isolated, disabled-by-default fake-gateway foundation, with immutable server prices, idempotent orders, signed test notifications, atomic access changes and reconciliation/concurrency/rollback tests. See [fake payment foundation](FAKE_PAYMENT_FOUNDATION.md). No production prices, merchant, routes or API enforcement are enabled; this is preparation for W5, not its acceptance or a basis for reducing the remaining estimate without sizing integration.
- Separate merchant eligibility from customer geography. Confirm the collecting entity, approved bank account, payer details, access dates, tax/invoice responsibilities and refund policy with the business owner before production activation.
- Implement server-priced orders in IDR, stable order/transaction references and separate order, checkout, payment, access, refund and payout states. The payer may differ from the learner and consenting guardian.
- Verify provider notifications using the selected provider's documented mechanism, check order/amount/currency and process duplicate/delayed/out-of-order events safely. Reconcile missing notifications against provider status. A browser success redirect must not grant access.
- Apply/revoke server-side entitlements transactionally and enforce them on the API, including solution/tutor/essay limits. Test two learners, expired passes, refunded orders, an event replay and a simultaneous checkout.
- If cards/gateway are selected, use hosted checkout/tokenisation so card numbers/CVV never pass through NextScholar servers. For direct bank, use only approved bank interfaces and trusted bank-credit evidence. Keep the chosen integration behind a small adapter; do not build a universal payment platform.
- Test pending virtual-account/QR payments, cancellation, failed card/3DS, expired checkout, duplicate paid notification, refund and dispute/manual reversal handling. Demonstrate reconciliation to actual provider records and an approved production smoke purchase/refund when authorised.
- Acceptance: a legitimately paid eligible family receives exactly the agreed access, forged/failed/pending payments grant none, refund/renewal/expiry follow policy, reports reconcile to immutable facts, and the business owner can reconcile actual fees/payouts/bank credits and monthly costs. Human owner records go/no-go.

### W6 — Marketing, communication and support

- Promote the approved marketing page while preserving `/register` → existing auth/onboarding. The pilot can remain invited; paid access and unrestricted public signup are separate decisions.
- Replace the screenshot's “pirated English books” task with **authorised references, original prompts/passages and private educator-owned calibration examples**. Record source/use permission; do not upload copied assessment books into the product or calibration corpus by default.
- Publish accurate Maths/English/GAT scope, AI feedback limits, pilot price/access dates, refund/support contact and a plain privacy explanation. Do not use invented testimonials or official-scholarship affiliation/result guarantees.
- Configure the sending domain and transactional-mail provider; verify SPF/DKIM and the provider's DMARC guidance, bounce handling, retries and duplicate suppression. Google OAuth identity is not proof that receipts or support email delivery works.
- Start WhatsApp with a simple verified support link. Automated messaging, parent score delivery and marketing broadcasts need separate consent/template/delivery decisions; do not make them a hidden launch dependency.
- Test support contact from a phone, payer/learner linking, receipt/access messages and an account deletion/export request. Set public support hours, severity handling and the backup owner.

### W7 — Full candidate and paid-pilot evidence

- Priority 14 fixes final wrong checkpoint progression and restored hint/Give up state. All 26
  local browser journeys now pass without expected failures. A combined real-database/backend
  journey also covers fake payment replay/refund, GAT resume, the separate fake essay-worker process,
  verified XP and league opt-out. This does not add connected GAT/league/payment learner routes or
  activate live services. See [the current journey evidence](LOCAL_FOUNDATION_JOURNEYS_2026_11_18.md).
- Priority 12 adds protected-asset authorization, raw-evidence browser permission restrictions,
  tutor reservation ownership checks and wider tutor leakage filtering. Migration `202611170059`
  is required before deployment; readiness checks effective browser read permissions. Local
  security/ownership regressions and the existing replay suites pass. This does not replace hosted
  acceptance or adversarial/live-provider evaluation; see [the security report](SECURITY_OWNERSHIP_REVIEW_2026_11_17.md).
- Priority 11 consolidated the preparation code into local commits and passed the combined suites/build after fixing erasure-preview integration, actual Next.js refetching retry and generated-artifact linting. Its two recorded browser expected failures were repaired in Priority 14. See [consolidation evidence and limits](CONSOLIDATION_REVIEW_2026_11_17.md). This is local engineering evidence; GitHub candidate CI and hosted release acceptance remain outstanding.
- Run CI on the exact candidate, including migrations/PostgreSQL, contracts/web, authenticated browser journeys and applicable batch checks. Explain legitimately skipped jobs; do not accept missing required evidence for changed scope.
- Priority 4 now supplies automated predecessor-migration, content-upgrade, collision, rollback and replay cases in CI; all four pass locally. See [populated-database regression coverage](POPULATED_DATABASE_UPGRADE_TESTS.md). Before release, also rehearse against an authorised disposable copy of the actual preceding hosted database; the synthetic predecessor fixture does not replace that operational evidence.
- Rehearse backup restore and application rollback with explicit owners and a recorded RPO/RTO target. Keep raw backups/private essays out of Git and obey operational retention.
- Priority 16 adds exported-snapshot restore comparison for all discovered application tables,
  sequence/table ACL/RLS checks, populated foundation restart/replay regressions and read-only
  aggregate operator diagnostics. The [recovery/rollback runbook](RECOVERY_ROLLBACK_2026_11_19.md)
  gives pause/restart order and external-system limits. Local restore proof does not establish
  hosted PITR, file-byte recovery, a previous-SHA deployment rollback or production RPO/RTO.
- Complete 390/768/1,440-pixel, keyboard and real phone screen-reader journeys, including maths/diagram alt text, timed assessments, league announcements and essay status/errors.
- Verify direct API access boundaries, no answer leakage, invitation/purchase/consent ownership and quotas under retries/concurrency. Bound load tests to the existing controlled smoke and a stated expected cohort concurrency.
- Freeze content/schema/model/policy IDs for the observation window. A changed model/rubric/prompt/evidence may require recalibration/release; a changed question may invalidate its review.
- Store only privacy-safe release metrics and evidence links. Do not put learner essays, names, guardian documents, tokens or full payment payloads in PR artifacts.

## 8. Review order and throughput control

Review starts as soon as a batch is frozen and technically ready; it runs alongside engineering. Do not wait for all product code to finish, and do not review items still being rewritten.

1. **Resolve review prerequisites first (28 Nov–2 Dec):** reviewer access/site reliability, metadata policy, N2/seed decisions and obvious accepted-quality findings that would otherwise invalidate early reviews. The six missing diagnostic packets were exported on 16 November.
2. **Review protected diagnostics early:** the 19 Maths diagnostic batches and English baseline/endline/reserve forms. Check outcome tags, unique answers, alternate forms, narrative/factual balance, marks, timing and protected-pool isolation. Start GAT form review as its blueprint/items freeze. Form difficulty is an educator judgement, not a validator's word-length proxy.
3. **Review foundation units with lessons:** Sec 1 number/fraction/percentage/ratio material, including the explicit N2 decision; English foundational vocabulary/grammar/cloze and the actual first-session route. Solve questions independently, then inspect the key/checker/hints/solution/alt text; editorial follows the fixed revision.
4. **Review remaining algebra/graphs, then geometry/measurement and statistics/probability:** cover both school years. Allocate specialist graph/geometry reviewers where practical. Lessons and worked examples need their own approval; question approval does not approve teaching material.
5. **Review remaining English reading/writing and GAT practice:** passages and learning examples must not reveal protected answers. Review all promised prompts and rubric wording; do not count 214 English groups as only 214 one-minute tasks.
6. **Calibrate real automated essay feedback:** a parallel English-educator lane as soon as the rubric/prompts and adapter freeze. It must finish before live student use. This is separate from approving objective-English answers.
7. **Re-review corrections, inspect the assembled forms/journey, then publish:** check exact fingerprints, form hashes and import identity. Run the full release gate after the final change. Never turn “ready” into “approved” automatically.

Within each ready queue, prioritise the first learner journey and high-impact diagnostic/geometry/checker risks, rather than numbering alone. A batch approval needs a human who has actually checked every selected item. Random sampling can audit a system; it cannot replace mandatory item approvals.

Track weekly: assigned items, academically approved current revisions, editorially approved current revisions, corrections outstanding, published revisions, review hours and oldest blocking issue. Forecast with `remaining review hours / committed reviewer hours per week`, using the slowest subject lane. Do not count an old approval after a revision changes.

## 9. Collection route decision and business finance — updated 24 November

**No bank, gateway or payment agency is confirmed.** Use the detailed
[payments/business-finance plan](BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md) as the
current contract. Bank transfer is a payment method; it can be collected through a
bank's own trusted integration or a third party. The earlier vendor shortlist was
research, not a selection or activation.

At M0 compare actual direct-bank/API/feed access with one gateway option. Select on
trusted confirmation, recovery, fees, payout reporting, support, merchant eligibility
and the market's required payment methods. Do not assume an Indonesian bank account
alone provides an API, instantaneous matching, foreign-card acceptance or access to
any particular gateway. Recheck current terms and eligibility directly.

Propose IDR sales/reporting and one one-off pilot pass. Start entity/bank/merchant
feasibility on 28 November while building the provider-independent core. Record actual
external lead times; the historical planning buffer is not a bank/provider SLA.
Cross-border cards, overseas local methods and multi-currency settlement are distinct
requirements to decide, not capabilities implied by domestic bank transfer.

Automatic access requires authenticated payment/credit confirmation and correct
allocation to the learner. Ordinary shared-account transfers with no trusted feed need
an explicitly approved manual verification process and support promise. A screenshot
or return URL cannot mark an order paid. If the automated route is not ready, continue
free beta or obtain a separate, disclosed manual-pilot business decision; move the paid
date if necessary. [Midtrans payment/status handling](https://docs.midtrans.com/docs/handle-after-payment)
and [Xendit payment events](https://docs.xendit.co/docs/payments-api-webhooks) illustrate
confirmation capabilities without selecting either vendor.

The expanded plan also covers plan/customer metrics, costs and expenses, FX, revenue
versus cash/payout, finance permissions, settlement/bank matching and versioned monthly
close/exports. Original project-hour totals are historical: reconcile the 92–166-hour
billing/finance envelope with W5/W3/W6/W7 overlaps and completed work before forecasting.

## 10. Missing considerations in the original timeline

| Missing dependency | Why it changes the schedule | Plan response |
| --- | --- | --- |
| Human approval throughput | Thousands of authored items still need independent decisions | Named roster, timed sample, weekly burn forecast, correction reserve |
| GAT is a new subject | Demo screens do not supply content ownership, sessions, scoring or persistence | Blueprint/content owner at M0; W2 starts immediately |
| Live essay delivery | Calibration/consent scaffolding does not invoke a provider | W3 includes adapter/runner/UI and private evidence, not only a feature flag |
| Minor/guardian/payer relationships | Learner, consenting guardian and paying account may differ | Explicit linking, current consent, safe sharing and appeal/support ownership |
| Hosting versus a deploy badge | Free review hosting/API may be unavailable despite a successful deployment | Paid learner tier, verified SHA/schema, alarms and hosted acceptance early |
| Production branch/configuration | Workflow requires `main`; integration has current code; Actions secrets are empty | Resolve release contract and secrets before rehearsal |
| Existing-database upgrades | Empty CI databases miss immutable-revision collisions | Upgrade/import test and restore/rollback rehearsal |
| Bank/merchant/channel readiness | Bank API access, merchant eligibility, matching and payout evidence can delay collection beyond coding | Start 28 Nov; evaluate bank and gateway without presuming selection; record actual lead times and fallback decision |
| League fairness and privacy | Replays, timezone changes and public names cause problems even in a small cohort | Durable event identity, fixed cutoff, opt-in/pseudonyms and anti-farming rules |
| Test evidence validity | Two questions/topic do not support precise outcome mastery or causal learning claims | Topic-level cautious reporting, matched forms and educator review; no official-score claim |
| Copyright/provenance | Reference gathering is not permission to redistribute or feed copied books into a product | Authorised references and original items/passages, with provenance |
| Email/support operation | A link alone does not deliver receipts, resolve access or handle safeguarding | Delivery tests, inbox/WhatsApp owner, published hours and backup |
| Holiday availability | Christmas/New Year overlap the proposed beta and payment activation | Staffed coverage or move the cohort; do not assume daily availability |
| Costs, finance and abuse | Usage estimates, supplier invoices, cash and multiple currencies differ; public signup increases spend | Durable usage/expense facts, explicit FX, finance reports/close, reconciliation, per-user/global caps and an approved budget |
| Marketing promises | “All subjects/full mocks/instant marking” can exceed delivered scope | Copy is checked against the release manifest before campaigns |
| Official application calendar | January assumptions and country schedules may change | Alvaro checks the official MOE country page at restart and before campaigns; dates are not verified by this audit |

The official Indonesia scholarship page could not be read reliably during this audit. Do not publish a countdown or promise a 2027 application/test date from the old roadmap. Use the [official MOE Indonesia scholarship page](https://www.moe.gov.sg/financial-matters/awards-scholarships/asean-scholarship/indonesia) as the source when it is accessible; a third-party expectation is not a confirmed deadline.

## 11. Gates, measurements and release record

### Required before the first real learner cohort

- Exact candidate SHA, schema/content hashes, passed applicable CI and stable hosted identity.
- All promised content current, reviewed and published; no unexplained release blockers or known answer leaks.
- Functional authenticated Maths, English and GAT journeys, including refresh/resume and cross-user denial.
- A functioning opt-in league with reconciled XP; no preview-only ranks/players exposed as real.
- Actual automated essay feedback with passing current calibration, privacy/release decisions and guardian consent; correct blocked/suspended behaviour.
- Current Mathematics tutor safety evidence and bounded cost/data-processing configuration.
- Accessibility, backup/restore, upgrade, rate-limit/load and rollback evidence; named primary and backup operators.
- Support, privacy/consent, content reporting and deletion procedure available to families.

### Additional paid-pilot gate

- The free beta supplies at least 14 meaningful days, repeat use and a witnessed league rollover. No unresolved security/data-loss/safeguarding/payment-critical issue; no blocking broken learner journey.
- Every beta learner is offered all three subjects and receives at least one supervised/observed opportunity to exercise the required flows. Proposed usability target: at least 80% of a minimum 10 observed learners complete the agreed core tasks without CTO intervention; if the sample is smaller, report it and treat conclusions as provisional.
- Payment success/pending/failure/refund, event replay and account ownership tests pass; the selected bank/gateway route is actually eligible/activated, with agreed access dates, receipts, exceptions and daily reconciliation. A manual-only route needs its own disclosed business decision and support capacity.
- Plan/customer metrics and cost/expense/FX capture operate from immutable source facts; sales/refunds/fees/payouts/bank balances reconcile; finance capabilities and private exports work; the monthly-close preparer/reviewer and adjustment policy are named. Current micro-SGD usage valuation is not automatically billed IDR expense.
- The paid-readiness adapter verifies the selected live rail and money/access invariants on the exact candidate, while human financial and release decisions remain separate. Do not simply flip the existing unverified payment-evidence placeholder.
- Run an authorised production purchase/refund rehearsal before accepting the first family payment; keep it documented and separate from fake test evidence.
- Actual essay/tutor cost and latency stay within the configured limits. Review a random 5% of beta essay feedback plus every appeal/safety flag; small samples do not establish broad marking accuracy.
- A human signs the exact release record and approves the cohort size, price and support cover.

Store a privacy-safe release record: SHA; source and database identities; review/publication coverage by subject; calibration/policy identities; test/restore/rollback links; unresolved accepted issues; cohort label/size; cost caps; operator/backup; go/no-go date. Put private identities and consent/essay/payment evidence in the approved protected systems.

Do not advertise pre/post diagnostic improvement as a causal result of the product. Check form equivalence, completion/attrition and exposure first. With two Maths items per topic, avoid precise claims about every sub-outcome.

## 12. Weekly CTO/agent checkpoint and restart instructions

At each weekly checkpoint, update one table with these columns:

| Work package | Owner | Baseline/candidate SHA | Accepted evidence | Remaining focused hours | External dependency/date | Blocker | Next decision |
| --- | --- | --- | --- | ---: | --- | --- | --- |
| W0–W7 | Assign at M0 | Exact hashes | Link actual results | Re-estimate weekly | Named owner and due date | Concrete missing condition | Continue / correct / move date |

Keep a separate content scoreboard by subject, using current-revision academic approval, editorial approval, publication and correction counts. Keep founder decisions separate from engineering tasks so a waiting decision is visible.

Claude/Codex should start the first post-finals session in this order:

1. Read this roadmap, the reconciliation audit and current Start here. Inspect Git/worktrees/claims; fetch fresh refs, preserve all local work and confirm whether integration moved beyond `3e6bbade`.
2. Continue from `audit/reconcile-2026-11-16` (merge `2897e8e2`), reconcile only any newer integration changes, prove the actual hosted baseline and open the M0 decisions/owner roster.
3. Confirm the six exported packets remain current, then complete the sanctioned diagnostic/seed path before assigning affected reviews.
4. Deliver one bounded vertical slice in each newly required technical lane; review existing stable content concurrently.
5. Run appropriate checks, submit bounded PRs with evidence, and keep the milestone table accurate. Reforecast from observed effort rather than adding untracked scope.
6. Stop before any release gate that lacks real evidence. Report the exact owner/action needed; never manufacture approvals or silently lower the product requirements.

Unresolved M0 choices: exact reviewer roster/hours; actual AI seats/usage availability and bounded lane ownership; any additional human implementation owner; approved GAT blueprint/volume; English route; whether production Maths full mocks are promised; N2 reopening; diagnostic shared-plan exception; collecting entity/merchant/bank eligibility; pass price/access/refund terms; separate development-subscription and production-provider budgets; hosting/domain; safeguarding/support/holiday cover. Resolve them at restart rather than assigning William project work during finals.
