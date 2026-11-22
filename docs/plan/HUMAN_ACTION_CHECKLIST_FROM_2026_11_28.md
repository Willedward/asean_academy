# Human action checklist — from 28 November 2026

Prepared 23 November for William and collaborators after preparation priorities 1–17.
This is a planning checklist, not a record of approval. Recheck Git, hosting, review
state and the linked roadmap at restart; the work may have changed. All owners other
than William are proposed until confirmed. Reviewer capacity and duration remain unknown.

The targets are invited free beta in late December 2026 and a small paid pilot in early
January 2027. Maths, English, GAT, leagues and real automated essay marking are required;
the tutor remains in scope. These dates are **not commitments**: move them if review,
provider, privacy, technical or acceptance gates are not met. William expects 30–40
hours/week; reviewers and Alvaro are part-time, with actual hours to be confirmed.

## First: restart and assign owners (28–30 November)

| Human action | Proposed owner / prerequisite | Output and completion criterion |
| --- | --- | --- |
| Refresh the actual release candidate, Git branches, hosting and outstanding PRs; verify who has access. | William; a technical collaborator can gather evidence. | Record exact SHA, integration state, hosted API/web versions, environment, outstanding changes and one integration owner. Run current CI; reconcile rather than overwrite local work. |
| Name Maths, English, editorial and GAT reviewers and book weekly hours. | William and subject owners. | Named people with access, committed hours, weekly targets and escalation contact; track actual reviewed current revisions, corrections and re-review. If hours are unknown, date forecast is unknown. |
| Decide scope and unresolved content issues: N2, the five legacy seed questions, diagnostic outcome tags B13/E13/B28/E27/E28, `n5-l1-515`, Maths full-mock promise, English route and GAT blueprint/content ownership. | William with subject educators; inspect [handoff](CURRENT_PROJECT_HANDOFF.md) and [roadmap](LAUNCH_EXECUTION_ROADMAP_2026_11_16.md). | Written decisions with owner, rationale and affected items; freeze each batch only after relevant corrections. |
| Select Indonesia business entity, bank, provider candidates, pricing and refund policy; start merchant onboarding. | William / business owner with Alvaro; recheck current provider eligibility, support for foreign cards, settlement, pricing and channel activation directly. | Merchant documents submitted, named provider contact, verified supported domestic/cross-border methods and dates; record pending decisions. Sandbox tests do not establish activation. |
| Decide pilot cohorts, safeguarding, consent, privacy/retention and support ownership. | William and business/privacy owner; seek qualified local advice where needed. | Agreed age/guardian process, data handling and deletion commitments, owner and backup, support hours and incident escalation. |

## Content review order

Review can run alongside implementation as soon as individual batches are stable and
technically ready. The progress figures below are prior local observations, not current
approvals. Check the latest readiness report and packets before assigning each batch.

1. **Prepare reviewers and resolve prerequisites.** William confirms accounts, access,
   metadata and the decisions above. Reviewers use [the Maths guide](MATH_REVIEWER_GUIDE.md)
   and the reviewer UI / `/admin/content` when hosted access is confirmed. The prior local
   inventory had 94 Maths batches, 90 technically ready and 4 complete; these labels do not
   prove approval or publication. Check revised packets and claims before work begins.
2. **Protected diagnostics first.** Maths reviewer(s) independently solve all 19 diagnostic
   batches; English educator reviews baseline, endline and reserve forms, including 15
   vocabulary questions, narrative/factual passages, timing, answer keys and isolation.
   GAT educator reviews the blueprint and forms when frozen. Confirm two distinct Maths
   38-item forms and their metadata. Output: item decisions and corrections plus an assembled
   form-level review; timing and difficulty require educator judgment.
3. **First learner journey and foundations.** Maths reviewer(s) check Sec 1 number,
   fractions, percentages and ratio after the N2 decision. English educator checks the
   selected introductory route, vocabulary, grammar and cloze. Review lessons and examples
   as well as questions. Output: reviewed current revisions, with corrections returned.
4. **Remaining Maths.** Review algebra/graphs, then geometry/measurement and statistics/
   probability across both school years; assign geometry/graph expertise where available.
   Solve independently and check answers, alternate valid forms, solutions, hints, diagrams,
   alt text and marking. Triage the 45 previously recorded Maths warnings with examples.
5. **Remaining English and GAT.** English educator checks reading/writing, passages,
   prompts and rubric; GAT owner checks original material and its approved blueprint.
   Triage the 23 previously recorded English quality findings. The current sanctioned
   English review catalogue omits 13 essay prompts, one rubric and five assessment forms;
   technical implementation must extend it before those items can receive supported
   review/publication decisions. Do not manufacture approvals to bypass this blocker.
6. **Essay calibration in parallel.** English educator evaluates actual provider/model,
   frozen prompts and rubric against authorised, privately held examples, including weak,
   strong and borderline work; check evidence citations, fairness and actionable feedback.
   Privacy owner checks consent and provider/data terms. Output: documented calibration,
   thresholds and human release decision for the exact configuration before student use.
7. **Correct, re-review, assemble and publish.** Codex/Claude can implement corrections,
   bump revisions and regenerate packets; the appropriate human reviewers repeat checks
   on changed revisions and record Maths/English plus editorial decisions themselves.
   Academic admin handles publication requests through the supported workflow. Review
   complete assembled forms and learner journeys, then verify exact content hashes/imports.
   A passing validator or a ready batch is never a human approval.

## Product, operations and acceptance — in parallel

| Human action | Proposed owner / prerequisite | Output and completion criterion |
| --- | --- | --- |
| Decide XP/streak and league policy, privacy and opt-in; check weekly reset and ties. | William with product/safeguarding owner; current implementation uses test policies. | Signed-off rules, cohort visibility, timezone and opt-out; a witnessed end-to-end rollover and access-control test on the candidate. |
| Evaluate tutor and essay live providers. | William, educator and privacy owner; actual integrations and credentials required. | Provider/model/prompt/rubric versions, approved budget and limits, failure/retry handling, data terms, safety and educational evaluation; hosted learner test and human release decision. |
| Complete GAT product acceptance. | GAT owner and William after blueprint/content/learner integration exist. | Reviewed inventory and lesson/form coverage, deterministic marking, protected pool isolation, timed/resume journey and accessibility checks. The existing GAT foundation is not a learner release. |
| Test merchant/payment and entitlements. | Business owner / William after merchant approval and real gateway integration. | Sandbox and authorised production smoke evidence for pending/failed/successful payments, duplicate notifications, correct learner access, settlement, refund/revocation and support. Confirm foreign-card acceptance with the provider; do not treat synthetic receipts as real. |
| Test hosted invitations and authenticated journeys. | William / named tester with Google sign-in; use fresh test accounts. | Exact API/web SHA and current schema, correct invite/wrong email/revoked invite, onboarding, diagnostics, lessons/practice, progress, tutor, essay, GAT and league journeys, including resume and failures. Verify phone/tablet/desktop, keyboard and real screen reader. |
| Rehearse backup, restore and rollback. | Named primary and backup operator; authorised isolated target and managed backups. | Review [recovery runbook](RECOVERY_ROLLBACK_2026_11_19.md); demonstrate actual hosted restore, object storage, role/permission and provider/payment reconciliation, prior-application compatibility, and record measured RPO/RTO. Local synthetic drills are preparation only. |
| Set up support, monitoring and communications. | William / Alvaro / designated support owner. | Tested support contact, incident/backup owner, alerts, cost caps and support hours; verified sending domain/delivery, consent-aware WhatsApp links, and accurate public claims and pilot terms. Use authorised reference material. |
| Observe real learners in founder/friendly-user alpha. | William and invited testers, after the above foundations work. | Record failures, accessibility issues, onboarding friction, provider behaviour and repeat usage; fix and retest blockers before inviting the wider beta cohort. |

## Release decisions and weekly tracking

- **Before invited beta:** release owner checks every mandatory subject and feature, reviewed
  published content, accessibility, safeguarding, hosted recovery and support. Review exact
  candidate readiness and unresolved issues; personally record go/no-go. If a mandatory
  gate is missing, move the beta date.
- **Before paid pilot:** complete meaningful beta observation and a witnessed league rollover,
  resolve critical incidents, activate the merchant, verify payments and settlement/refunds,
  agree terms and support, then personally record the paid go/no-go. The roadmap uses at
  least 14 meaningful beta days as a planning gate; a quiet holiday cohort is not evidence.
- **Every week:** track approved current item revisions by subject and review role, hours
  actually available, corrections/re-review, candidate CI and hosted evidence, GAT progress,
  essay calibration, merchant activation and open blockers. Reforecast from measured
  throughput and the slowest review lane; do not count assignments as completed reviews.

Technical collaborators can prepare packets, build missing workflows, run tests and present
evidence. Human reviewers and owners must make their own educational, financial, privacy and
release decisions. No one should record those decisions on another person's behalf.
