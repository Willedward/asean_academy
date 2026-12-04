# Payments, plans, business reporting and monthly finance operations

Planning date: **24 November 2026**, Asia/Singapore. Work starts **28 November onward**,
after finals. This document extends W5/W6/W7 in the [launch roadmap](../LAUNCH_EXECUTION_ROADMAP_2026_11_16.md)
and the [human checklist](../HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md). It authorises planning,
not implementation, account opening, money movement, prices, tax policy or production release.

**No collecting bank, gateway or payment channel is selected.** The proposed design supports
one chosen collection route initially. All defaults below require the appropriate business
owner's decision before production. Preserve academic review, privacy, consent and release gates.

**25 November authorised preparation:** [follow-up task 2](AI_USAGE_COST_EXTRACTION_2026_11_25.md)
implements nonproduction read-only tutor/essay valuation extraction and private exports.
This narrowly scoped B4 groundwork does not authorise the remaining production packages or
complete invoice/expense/FX/close work. Required supplier-call and charged-failure evidence
gaps are now explicit; preserve the distinction between execution valuations and supplier bills.

**26 November authorised preparation:** [follow-up 7](AI_CALL_RECEIPTS_2026_11_26.md) implements
per-dispatch AI receipts, retained failure/unknown evidence and report precedence over reservation
proxies. It leaves commercial decisions, production finance access/retention, supplier-invoice
reconciliation and financial close outstanding. Estimates require the existing restart reforecast.

## 1. Intended outcome and scope

Parents can buy a clearly described pass for a linked learner, see reliable payment status,
and receive access automatically after trusted payment confirmation when eligible. William
can answer: how many registered/paying/active learners there are, which plans were purchased,
what was collected/refunded, what is due from the collector, what reached the bank, and what
each month and plan costs. Finance staff can reconcile and export records without reading
students' answers or essays. Routine successful payments should require no staff approval.

For the first paid pilot, propose one versioned, one-off pass sold in IDR, one learner per
order, one selected payment integration and explicit service dates/quotas. The data supports
future plan versions and repeat purchases; a multi-plan pricing catalogue can be configured
later. No specific price, plan name or payment vendor is approved here. Defer automatic
renewal, instalments, partial-refund automation, multi-child baskets, complex proration,
referral commissions, multi-currency checkout and simultaneous multi-provider failover.
Required subject/feature scope from the roadmap is retained.

This is a small billing and financial subledger with accountant-ready exports, not a new ERP
or an assertion that an application dashboard satisfies statutory accounts or tax filing.

## 2. Existing implementation and boundaries

| Existing evidence | Reuse | Still missing |
| --- | --- | --- |
| [Priority 10 fake-payment foundation](FAKE_PAYMENT_FOUNDATION.md); `payment_contracts.py`, `payment_repository.py`, `fake_payment_gateway.py`; migration 58 | Patterns for immutable offers, server price, payer/learner distinction, idempotency, atomic receipts/grants, reversals and tests | Live merchant/bank connection, payment routes, production entitlements, settlement/bank reconciliation and finance reporting |
| `tutor_service.py`, `tutor_repository.py`, `tutor_contracts.py` | Request/model/token attribution, reservation/committed usage and admin usage concepts | Unified business-cost facts, invoice reconciliation, expense/FX allocation and plan profitability |
| `english_essay_allowance.py` and essay provider/allowance repositories | Submission/call/reservation identity, bounded allowances and cost evidence | Selected live-provider billing integration and consolidated financial reports |
| Existing admin analytics | Authentication and academic operational reporting patterns | Explicit finance capabilities, payer/customer UI and private business reports |
| Priority 15 readiness and Priority 16 recovery tooling | Fail-closed evidence checks, private diagnostics and restore regression patterns | Authoritative production billing evidence adapter, new financial-data/restart acceptance |

`payment_test_*` stays synthetic. Do not rename its records to live payments, wire
`has_test_access()` into production access, or copy its invented HMAC scheme into a provider
adapter. Its original-paid-time start, non-stacking passes and full-refund-only rules are
fixture assumptions, not approved commercial rules. Real providers may deliver equivalent
events with changed delivery metadata: follow their documented event identities and verification.

Existing `actual_cost_micros_sgd` is operational execution-cost evidence; it does not by
itself prove the amount on a supplier invoice. Coding subscriptions and production API usage
are separate expenses. Previous [capacity forecasts](CAPACITY_AND_COST_MODEL.md) are budgets,
not actual spending or invoices.

## 3. Decisions required at M0, 28–30 November

| Decision | Proposed default / question | Owner and recorded output |
| --- | --- | --- |
| Collecting entity and account | Which entity owns the sale and receives funds? Is the bank account authorised for that entity and collection method? | Business owner, William; entity/account alias, responsible operator, eligibility evidence stored privately |
| Collection route | Direct bank with trusted API/feed, gateway-supported bank transfer/other methods, or explicitly manual pilot? | William/business owner after capability spike; dated decision and actual channel/merchant acceptance |
| Geography | Indonesia first; decide whether foreign-issued cards are mandatory for the first paid cohort. Foreign cards and overseas local transfers/wallets are different requirements. | Business owner; supported-country/payment promises and exception policy |
| Offers | Plan names, included Maths/English/GAT/tutor/essay scope, IDR price, discounts, service interval and limits | Business owner with educator/CTO; versioned offer and customer terms, no client-supplied price |
| Start/end policy | Choose fixed cohort dates or rolling duration, and confirmation versus activation start; see below. Define late joining and delayed payment. | Business owner; one precise policy version per offer |
| Renewal/change | Initially explicit repurchase, no auto debit. Decide whether same-plan renewal extends remaining coverage; upgrades/downgrades/proration deferred. | Business owner; renewal and duplicate-purchase policy |
| Refund/dispute | Eligibility, full/partial treatment, service suspension, appeal, mistaken duplicate purchase and approval authority | Business owner with accountant/adviser; customer-facing policy and internal approval rules |
| Payer/guardian | Who may buy for whom, how the relationship is verified and what progress a payer may see | Privacy/business owner; linkage/consent workflow. Paying alone does not establish guardianship or consent. |
| Finance conventions | Reporting timezone proposed `Asia/Jakarta`; IDR reporting currency; tax display, invoice/receipt requirements, recognition, FX and rounding policies | Business owner and Indonesian accountant; applicable framework and mapping, no assumed tax rate/retention period |
| Access/close authority | Who can view finance, verify bank credits, approve refunds/expenses, close/reopen months and export identifiable data? | William/business owner; named primary/backup and capability matrix |
| Budget/service levels | Monthly production AI/hosting ceiling, pilot cohort limits, support hours, alert recipients and acceptable activation delay | William; actual budget and measured service objectives, not promises based on coding subscriptions |

If a decision is unresolved, record its owner and due date. Build common structures against
documented interfaces; do not activate an unapproved default to save the calendar.

## 4. Choose a collection route without coupling the core to a vendor

Bank transfer is a **payment method**. A direct banking integration or a gateway is the
**confirmation/collection integration**; a gateway can itself support bank transfers.

| Route | Trusted proof and matching | Automation feasibility | Work/limits to establish |
| --- | --- | --- | --- |
| A. Direct bank integration | Bank-authorised API/feed or authenticated callback; bank transaction identity and destination account; unique reference/virtual account if supplied | Possible if actual feed latency, permissions and matching meet the target | Account/API eligibility, sandbox, callback authentication, polling/pagination, credit/reversal semantics, fees and support. Confirm with the actual bank; no API access is assumed. |
| B. Third-party collector | Selected provider's authenticated notification/status API and merchant/channel identity | Normal confirmed payments can activate automatically | Merchant/channel activation, hosted checkout, event/status/refund rules, fee/payout reports, reconciliation and production smoke |
| C. Ordinary bank transfer without a trusted feed | Authorised finance operator checks a bank-origin statement/record against an order | Explicit manual-assisted workflow; cannot promise minute-level activation | Secure statement import, trusted bank credit verification, independent matching and audit. Payer screenshot merely opens a case. |

Best-case recommendation: choose A or B on evidence of trusted automatic confirmation,
reasonable costs, reliable operations and actual eligibility, then implement **one** route.
One shared bank account, screenshot, matching name or a unique payment amount alone does not
meet the automation contract. Do not scrape internet banking or email/SMS notifications as
an unapproved substitute for bank integration.

By 6 December, demonstrate one confirmed route or record the paid date as at risk. If neither
automatic route is available, continue free beta; a limited manual paid pilot is a separate
business decision with disclosed turnaround/support hours, not an automatic fallback.

Vendor selection scorecard: eligibility/document lead time, domestic/foreign methods actually
activated, confirmation/reversal latency, authoritative status recovery, event authentication,
refund/dispute support, gross/fee/net settlement reporting, payout/bank references, all-in
transaction/monthly/refund/FX charges, sandbox realism, support escalation, privacy/data terms,
rate limits and service reliability. Obtain current quotations; no fees or activation SLA
are invented by this plan.

## 5. Commercial rules to freeze before selling

### Identity, plans and access

- Use an authenticated payer profile and a verified payer–learner relationship before
  checkout. Derive payer from the session and validate the learner server-side. One payer
  may fund several learners through separate initial orders. Account creation/linking is a
  pre-checkout flow; webhooks do not create arbitrary learner accounts from names/emails.
  A payer account must not be given learner enrolment or included in student counts merely
  to fit the existing role model. B1 must add the needed billing identity/permissions to
  authenticated principals without treating every parent as a new student or academic admin.
- Offers have immutable revisions: plan family, price, currency, discount/tax components,
  capabilities, quota policy, service dates/duration, expiry, terms/refund policy and eligibility.
  Store the accepted version on the order; later pricing edits do not rewrite old purchases.
- Preserve separate clocks: order/checkout creation, actual confirmed payment, notification
  receipt, verified observation, access activation, service start/end, refund and bank payout.
  Store UTC instants. Interpret customer dates in a named timezone; use half-open access
  intervals `[start, end)` and explicitly define calendar months versus elapsed-day durations.
- Recommended rolling-pass policy if chosen: service starts at successful activation, not
  while a legitimate payment is delayed in confirmation. Preserve true paid time separately.
  A proposed same-plan renewal starts at `max(existing_eligible_nonrevoked_end, activation_time)`, serialized per
  learner/plan; only after human approval of this policy. Fixed-cohort offers instead retain
  explicit cohort start/end and late-join terms. Do not silently mix these policies.
- Block accidental duplicate checkout while an equivalent attempt is pending; a second
  distinct paid order is real money and needs the chosen renewal/duplicate-purchase rule.
  A duplicate event for one transaction never adds a second pass. Renewal allocation must
  be reproducible when concurrent payments arrive in different orders.
- Enforce paid capabilities on every relevant server operation: start/resume/submit, solution
  access where restricted, tutor reservations and essay feedback requests. Billing access is
  additional to enrolment, invitation, published content, provider release/consent and quotas.
  Payment does not approve draft lessons or override academic/safety controls.
- Before checkout, check sellability and learner eligibility. If payment later succeeds while
  activation is blocked, record `paid_activation_held`, explain it to the payer and alert staff;
  preserve money evidence and apply the agreed fulfil/refund rule. Do not consume a rolling
  pass silently while no service is available.
- On expiry/refund, preserve learning evidence. Decide permitted read-only/free access and
  owned in-flight work separately. Proposal: allow saving already-started work during a short
  documented grace interval, but no new charged AI reservations or new paid sessions after
  expiry; any server-confirmed in-flight call keeps its existing reservation/receipt. The
  grace policy is a business decision, not a client bypass.
- A financial renewal does not automatically issue a new protected diagnostic attempt,
  reset assessment exposure, clear usage history or inflate XP. Define quota-period boundaries
  independently and prevent quota farming through overlapping passes/refunds.

### Payment, refunds and exceptions

- Grant only from a verified successful charge/bank credit allocated to the exact order,
  merchant/account, environment, amount and currency. A card authorisation or checkout redirect
  is not automatically a captured payment. Record customer payment separately from merchant payout.
- Checkout expiry stops instructions, not the ability to recognise later real money. A late
  valid payment follows the agreed fulfil-or-refund rule; a failure/pending event cannot
  overwrite confirmed payment. A reversal cannot be undone by a delayed paid event.
- Underpayment, overpayment, unknown reference, split deposit, two order references or a
  currency mismatch create an unapplied/exception case. No amount is silently rounded,
  assigned to another child, lost or counted twice. Pilot exact-payment matching can hold
  these cases for finance resolution; implement partial allocation only when explicitly scoped.
- Refund request, approval, submission, provider confirmation and bank payment are distinct
  events. A requested/failed refund must not appear as cash returned. Proposed full refund:
  revoke the affected grant after confirmation, with an explicit earlier fraud/chargeback hold
  if policy requires it; unrelated valid coverage remains. Handle renewal chains explicitly
  when an earlier grant is reversed; do not silently rebase a purchased future period.
- Partial refunds are manual/provider-console only initially if supported and legally/business
  appropriate; import their verified amount and approved access outcome. Do not omit the
  accounting record because automated partial-refund entitlement logic is deferred.
- Manual credits, goodwill access, refunds and corrections require named actor/reason, immutable
  audit and source evidence. Record complimentary access separately from paid sales. Where one
  founder must perform two roles during a small pilot, log that exception and arrange later
  review; never fabricate a second approver or let a payer approve their own transfer evidence.

## 6. Technical architecture and transactional boundaries

```mermaid
flowchart LR
    P[Payer and linked learner] --> O[Server-priced order]
    O --> R{Selected collection route}
    R --> B[Direct bank adapter]
    R --> G[Gateway adapter]
    R --> M[Explicit manual verification]
    B --> V[Trusted payment observation]
    G --> V
    M --> V
    V --> T[Atomic payment allocation and entitlement]
    T --> Q[Durable outbox]
    Q --> N[Receipt and status notification]
    T --> F[Financial facts and reconciliation]
    U[AI usage and supplier expenses] --> F
    F --> D[Admin reports and versioned monthly close]
```

Create production tables/modules with additive migrations; preserve all fake fixtures.
Keep the integration in the existing learning API and PostgreSQL initially. Use bounded
workers/outbox jobs instead of adding a separate billing microservice or heavyweight event bus.
Routes and table names below are proposals to confirm in an implementation issue.

### Core records and constraints

| Proposed record/group | Essential fields and invariants |
| --- | --- |
| `billing_payers`, `billing_learner_links` | Auth user, minimum invoice contact, learner, relationship/verification state, actor/times; no email/name-only authorisation. Financial permission does not imply guardian access to progress. |
| `billing_offer_versions` | Plan family + immutable revision, policy/price/feature/quota/service snapshot and sellable window; preserve original contract and discount/tax metadata. |
| `billing_orders`, `billing_order_lines` | Server UUID/public safe reference, payer, learner, immutable offer/amount/terms snapshot, idempotency key, sale kind (first/renewal), expected currency. Pilot enforces exactly one line/learner. |
| `billing_checkout_attempts` | Order, adapter/merchant/environment, local and remote idempotency reference, creation/unknown/pending/terminal state, instruction expiry and safe checkout details. Remote timeout is `unknown`, not a reason to charge again. |
| `billing_notification_inbox`, `billing_payment_observations` | Transport receipt, scoped external event ID, payload hash, verified provenance, received/provider times, minimal normalized fields, processing/retry state and protected evidence pointer if necessary. No full provider payload in general logs. |
| `billing_payments`, `billing_allocations` | External transaction identity unique per adapter+merchant+environment, original paid/credit amount/currency/time, allocated/unapplied amount and verified source. Allocations cannot exceed confirmed gross funds. Cumulative succeeded refunds cannot exceed the refundable original amount less prior refunds/reversals; reserve refundable balance for in-flight requests to prevent concurrent double refunds. Refunds link to the original allocation and adjust net balances/coverage, not a second competing allocation. |
| `billing_entitlement_grants`, grant events | Learner, order line, source allocation, immutable policy/coverage schedule, activation/hold/revocation events. Uniqueness prevents duplicate grant per fulfilment; overlapping coverage does not double student counts or quotas. |
| `billing_refunds`, dispute events | Requested/approved/submitted/succeeded/failed/unknown, original payment, amount/currency, stable remote request ID, actor/reason, confirmation and access-effect evidence. Never infer success from a timeout. |
| `billing_reconciliation_runs`, exceptions | Source, time window/cursor, counts, observation IDs, matched/unmatched reasons, resolution actor and audit. Stable dedup across repeated imports/runs. |
| Settlement batches/items and bank statement imports/lines | Immutable provider/bank references, account alias, original currency, gross/fee/refund/adjustment/net amounts, payout/value date, file checksum and parser version. One line cannot be reconciled twice. |
| Supplier expenses/invoices, expense payments and cost facts | Service period, invoice/payment dates, category, environment, provider/model/request attribution, valuation/pricing version, original currency, FX/version, estimated/invoiced/paid status, private evidence reference and adjustment links. |
| Monthly closes and exports | Reporting period/timezone, as-of/watermark, metric/recognition/allocation/FX versions, completeness checks, immutable totals/export checksum, preparer/reviewer and reopen/adjustment history. |

Do not create every group as a standalone subsystem immediately. The implementation design
can combine small related tables, but must retain these identities, states and accounting
boundaries. Index learner coverage, payer/order idempotency, external transaction identity,
unprocessed inbox/outbox, reconciliation time windows and service-period report queries.
Use foreign keys, unique constraints and row locks for invariants rather than UI assumptions.

Monetary rules: sales/payment amounts are explicit whole IDR where the chosen contract requires
it; adapters parse decimal strings exactly and reject unsupported fractional amounts. Fees,
FX, taxes and AI valuations need their own fixed-precision decimal or integer-unit schema.
Record unit/scale/currency explicitly, never binary float. Current micro-SGD values remain
micro-SGD; they cannot be relabelled rupiah or divided by an implicit currency factor.

### Independent state machines

| Aggregate | Proposed states / interpretation |
| --- | --- |
| Order | Open → pending payment → paid allocated / paid activation held → fulfilled; cancellation/expiry of instructions does not erase a later payment |
| Checkout attempt | Creating → unknown or pending → confirmed/failed/expired/cancelled; retry/status recovery is attempt-scoped |
| Payment | Confirmed transaction with separate allocation and reversal records; no single mutable flag represents every financial fact |
| Entitlement | Scheduled/active/held/expired/revoked, derived from interval and events at server time |
| Refund | Requested → approved → submitted/unknown → succeeded/failed; settled refund amount and access effect tracked separately |
| Payout | Reported/expected → bank matched or exception; distinct from customer payment |
| Close | Draft → reconciled → reviewed/closed; later correction creates adjustment/new version |

### Safe checkout and confirmation processing

1. Authenticate payer; validate current learner link and eligibility, chosen offer, sale period,
   price, quota/access policy, discounts and tax components on the server. Create durable
   order/attempt and stable remote reference before external work. Rate-limit order creation.
2. Call the selected adapter with a stable idempotency key. If creation/response is lost,
   query/recover the same remote attempt. If the rail lacks reliable remote idempotency,
   hold ambiguous outcomes for reconciliation instead of blindly repeating the charge.
3. Persist/return only the intended checkout URL or bank instructions. Redirects are constrained
   to approved provider hosts; no card/CVV collection by NextScholar.
4. Verify callbacks using that exact provider/API version's documented mechanism and merchant/
   destination/environment scope. Persist a durable inbox receipt before acknowledging delivery.
   Unverified/rejected deliveries never enter the trusted-payment handler. Avoid slow external
   calls inside the public webhook acknowledgement path.
5. A bounded worker obtains authoritative status if required, validates stable transaction/
   order/account/amount/currency and locks the affected order/allocation/coverage records.
   Dedupe delivery identity separately from business payment identity. Different valid
   deliveries of one payment must not create two payments or grants; conflicting facts create
   an exception. Never blindly copy fake raw-byte-equality semantics into a real protocol.
6. Atomically persist trusted payment/allocations, current order outcome, entitlement events
   and financial/outbox events in one transaction. Roll back all if any invariant fails.
7. A notification worker sends the receipt/status update with a stable dedup key. Email failure
   does not undo paid access. A repeated callback/worker run is safe after process restart.
8. The payer sees the server's current order and activation state. Polling/status UI reads
   owned records and triggers only bounded reconciliation; browser parameters never mark paid.

Manual bank route: an uploaded receipt creates a claim only. An authorised operator imports
or inspects bank-origin evidence, confirms destination/reference/amount/value date and records
the matching bank transaction. Only the explicit trusted verification command creates the
payment allocation. Duplicate statement lines cannot unlock twice. Split/ambiguous matching
requires a resolution case. A low-trust upload must never be normalized as an authenticated
bank callback. Grant changes are audited; staff cannot edit the price to make a mismatch vanish.
A statement file checksum proves deduplication/integrity of that import, not bank authenticity;
the operator must establish its bank origin. Keep that authority distinct from payer uploads.

## 7. APIs, jobs and operator screens

| Proposed surface | Authentication / responsibility |
| --- | --- |
| `GET /billing/offers` | Return currently sellable, appropriately disclosed offers; no secrets/private eligibility data |
| `POST /billing/orders` | Authenticated payer, authorised learner, offer key, accepted terms version and idempotency key; server price |
| `POST /billing/orders/{id}/checkout` | Owned order, stable attempt creation/recovery; no browser-selected merchant or paid status |
| `GET /billing/orders/{id}` and receipts | Owned payer scope; learner receives only their own access summary, not another payer's billing identity |
| Selected webhook endpoint | Provider-authenticated transport, body/size/rate controls, durable inbox and strict environment isolation |
| `GET /billing/access` | Current owned coverage/limits; protected service APIs still enforce independently |
| Admin finance summary/orders/exceptions | Explicit finance capabilities and server-side field minimisation |
| Admin bank import/matching, expense/invoice entry | Finance write capability, validation/checksum, reason/audit and separate approval controls |
| Admin refund/reconciliation/close/export commands | Specific capabilities, idempotency, current-state validation and audit; refund creates a request, not a forged success |

Use the repository's versioned API conventions; exact endpoint namespace and schemas must
be reviewed against existing OpenAPI contracts. Do not expose a generic endpoint for writing
payment state, XP, model costs or arbitrary entitlement capabilities.
Update generated OpenAPI/client contracts and owned-response fixtures with the actual routes.
Add an authoritative paid-readiness adapter for the chosen production rail, reconciled money/
access state and current acceptance evidence; the existing `payments.release_evidence`
placeholder must stay unverified until these checks exist. No constant flip or caller-supplied
"approved" file can substitute for it, and technical checks cannot record human decisions.

Workers: durable inbox processing, checkout-create recovery, status reconciliation, instruction
expiry, refund confirmation, settlement/bank imports, notifications, cost ingestion and report
generation. Bound batches and concurrency; use leases/fencing, exponential backoff with jitter,
dead-letter cases and persistent cursors. Expiry at request time is authoritative; an expiry
worker is convenience only. Separate live/test credentials, jobs and storage.

Proposed healthy-system target: **95% of eligible verified successful observations grant within
60 seconds of durable receipt**, with paid-without-access alerts at two minutes. This is an
internal target to measure, not a guarantee from the parent's transfer click. Reconciliation
can run every 2–5 minutes on recent pending/unknown attempts **only where bank/provider limits
and feed latency allow**, using pagination, overlapping lookback and dedup. Daily wider sweeps
catch older gaps; cursor catch-up must not skip a payment that arrives late. Set actual alert
thresholds from observed merchant/channel behaviour and cohort size.

Operator dashboard: oldest inbox/outbox age, last successful status/settlement/bank sync,
paid-without-grant, active-grant-without-authorised-payment (excluding labelled complimentary
access), ambiguous deposit, refund age, payout mismatch, incomplete costs, export failures
and spend/cap alerts. Use aggregate counts/safe IDs and restricted drill-down, not raw payloads.

## 8. Business metrics with stable definitions

Every metric/export records period, timezone, as-of time, definition version, filters,
currency/FX policy, inclusion of tax/fees and data-completeness state. Exclude test/fake,
development/evaluation and complimentary records from paid sales by default. Do not add
orders, payment attempts, financial allocations and bank payouts together as separate revenue.

| Metric | Definition / avoiding misleading totals |
| --- | --- |
| Registered learners | Distinct eligible learner accounts as of a time; separate test, deleted and blocked accounts |
| Purchasing learners in month | Distinct learners with qualifying confirmed purchases in the period; expose refunded-sale treatment |
| Active paid learners | Distinct learners with valid qualifying paid coverage at the as-of instant; count overlapping grants once in total |
| Learning-active learners | Distinct learners with defined qualifying learning activity in period; never equate to registration or payment |
| Purchases by plan | Confirmed paid order lines grouped by immutable plan/price version and first purchase/renewal classification |
| Active by plan | Learners with current coverage per plan; per-plan subtotals may overlap and must be labelled, not summed blindly |
| Cash collections | Confirmed customer money by actual payment date, with tax shown separately when applicable; unpaid orders are excluded |
| Net cash collections | Collections minus confirmed cash refunds in the selected period; discounts already reduce checkout price and are not another cash outflow |
| Earned/service-period revenue | Schedule under the accountant-approved recognition policy; separate from payment/activation/payout dates |
| Collector receivable / payout | Confirmed collector balance, reported fees/adjustments and pending/received bank payouts; payout is not another sale |
| Renewal / expiring coverage | Eligible expiring learners who renew under a stated observation window and denominator; no MRR/ARR or subscription churn claims for one-off passes |
| Activation/payment reliability | Verified-to-active latency, unresolved paid cases, attempt/confirmation rates with explicit denominator and age window |
| AI cost per learner/plan/feature | Attributed production execution valuation and invoice-adjusted totals, each labelled; use served or active learner denominator explicitly |
| Contribution | Approved net revenue measure minus specifically defined direct AI, payment and other direct service costs; disclose allocation and unallocated costs |
| Operating result estimate | Contribution minus specified operating expenses; mark incomplete expenses/tax treatment. Never label gross collections as profit. |

Dashboard views: founder summary; plan/learner cohorts; order/payment/refund timeline;
cash/payout/bank reconciliation; tutor/essay costs and limits; expense/invoice register;
exceptions; monthly close and exports. Global filters: period, plan/version, sale kind,
subject/feature, channel, currency, live/test scope and reconciliation/completeness state.
Use stable learner IDs by default; parent contact details require a separate authorised view.
Historical plan attribution uses coverage/plan at activity time, not today's plan.

Pilot query directly from indexed source tables or versioned SQL views; add cached summaries
only after measuring need. Aggregation jobs need replay/backfill and source-watermark checks.
Keep live operational views distinct from closed-month snapshots.

## 9. Costs, FX, expenses and pricing feedback

Maintain four distinct quantities: **budget reserved**, **execution cost valuation**,
**supplier-invoiced expense** and **cash paid**. Unused/released reservations are not expense.
The current ledger's `actual` label must be explained as execution valuation unless reconciled
to a supplier invoice. Capture charged failures, timeouts, retries and shadow calls as applicable;
one provider call may be billable even if the learner never saw a response.

Cost facts carry stable call/job/usage ID, request/submission, environment, learner and
coverage/plan attribution, provider/model, feature, usage units (input/output/cached/reasoning
tokens where available), effective pricing version, original currency/unit, estimate/billed
classification and adjustment links. A financial adapter reads existing tutor/essay records;
do not add fragile direct finance writes that make a successful learning request fail. Capture
through a durable outbox or replayable ingestion with cursor, unique source ID and completeness
monitoring. Distinguish a budget reservation retry from an additional charged provider call.

Select one canonical cost fact per actual provider call, unique by source/environment and
call identity. Reservation records, committed usage entries, provider receipts and message
token summaries are corroborating views of that call, not four separate expenses. An invoice
revalues/reconciles the canonical valuation or adds a labelled variance; it must not count
the whole usage estimate again as a second billed expense. Keep distinct genuinely charged
retry/shadow calls even when they share one learner request. Document the source precedence
and allocation rule when an API does not expose per-call identifiers.

Reconcile provider invoice periods and credits/discounts to those estimates. Append invoice/
credit adjustments without rewriting request history. Shared provider invoices may have no
per-call final charge: allocate the variance by an approved method (for example, proportional
valued usage), show the residual/unallocated amount, and label attributed billed values as
allocated rather than individually metered. A credit balance top-up is not automatically
consumption expense; capture service use and cash movement separately.

Expense register categories: production AI; hosting/database/storage/email/observability;
gateway/bank/FX charges; reviewer/contractor service; marketing; coding subscriptions; other
approved operations. Each invoice/expense stores vendor, service period, invoice date, due/
payment date, original currency, taxes if supplied, private evidence, approval and category.
Prevent counting an invoice and its payment twice. Record founder-funded expenses/reimbursements
and owner contributions separately from customer sales; compensation/loans/capital and tax
mapping follow the accountant's decisions.

Preserve original currency and actual bank-paid amount. Convert reports with a named FX source,
date/rate, precision, rounding and policy version; never convert a closed month using today's
rate. Preserve supplier invoice FX and bank conversion/fees separately. Do not add SGD, USD
and IDR totals, or convert by changing the currency label. Round at an explicitly chosen stage
and post/identify any residual. Rates and applicable tax rules require actual evidence/approval.

Pricing worksheet after pilot data: declared price less refunds/discounts and applicable
tax effects, payment fees, expected and high-usage AI cost, allocated infrastructure,
support/reviewer cost and a chosen margin reserve. Show average and high-usage scenarios,
free-versus-paid usage and uncertainty. Set learner and academy spend caps, billing anomaly
alerts and gracefully exhausted allowances; a low-margin plan must not silently select a
different uncalibrated model. Propose 50/75/90/100% budget alerts, then confirm actual thresholds.

## 10. Financial records and monthly close

Use an append-only financial subledger/facts layer with deterministic event IDs, source links,
reversal/adjustment entries and exports mapped to an accountant-approved bookkeeping system.
Do not build payroll, tax filing or a full general ledger inside the learner product.
If journal entries are generated, use an approved account map and balanced debit/credit lines
per currency or an explicit FX-clearing entry; debit/credit rules and recognition remain
accountant-reviewed. Source business facts are retained even if an export mapping changes.

Illustrative mappings only: confirmed customer payment may debit bank/collector receivable
and credit a customer advance/deferred balance until the approved service obligation is
satisfied; fees reduce the collector receivable against the mapped fee expense; payout moves
collector receivable to bank and creates no second sale. Actual tax, revenue and cash/accrual
treatment depend on the entity, contract and applicable framework. Recognition timing cannot
be inferred from a webhook alone. [IFRS 15 overview](https://www.ifrs.org/issued-standards/list-of-standards/ifrs-15-revenue-from-contracts-with-customers/)
is a general design reference, not a determination of the entity's Indonesian reporting duties.

### Daily/weekly operational reconciliation

- Match confirmed payment to order, allocation and access outcome; resolve unpaid grants and
  paid-without-access. Inspect late/ambiguous deposits and refund/dispute states.
- Match provider-reported charges/refunds/fees/adjustments to settlement batch, expected net
  payable, payout reference and bank credit. Support aggregated/partial payouts and timing
  differences explicitly. Do not infer fees simply as order amount minus one bank deposit.
- For direct bank collection, match bank credit to order and actual bank fees separately;
  there may be no collector receivable stage. Handle reversals and value-date differences.
- Reconcile invoice/usage intake and alert on missing supplier data, unexplained cost spikes
  or stopped ingestion. Preserve free-beta costs and distinguish production from development.
- Staff see exception reason, evidence pointer, amount and age; resolution uses audited actions,
  never spreadsheet edits to the operational payment state.

### Proposed month-close procedure

1. Reporting month is a named timezone interval, stored as UTC boundaries. Record both
   transaction occurrence and receipt/import/recording times. Prepare an as-of snapshot with
   sync watermarks and explicit missing invoices, fees, statements and unmatched cases.
2. Proposed owner: finance preparer, reviewed by business owner/accountant. Start a provisional
   close in the first 3–5 business days of the next month; finalise only with adequate evidence
   or explicitly documented accrual/estimate treatment. No invented holiday/filing deadline.
3. Reconcile sales/confirmed refunds, bank/collector balances, fees, unapplied deposits,
   deferred/service-period balances, supplier invoices, expense payments and reimbursements.
   Distinguish outstanding receivables/payables from cash movement. Explain opening + inflows
   − outflows = closing cash, using reconciled accounts; keep non-cash journals separate.
4. Review and record approved recognition/FX/shared-cost allocations and exceptions. Produce
   sales-by-plan, active learner snapshot, cash flow, costs by category/feature, contribution,
   expense/payable and reconciliation schedules; include completeness/estimate flags.
5. Generate private CSV/Excel-compatible exports with stable IDs, original/report currency,
   policy/definition version, period, generation/as-of time and checksum. Formula-neutralize
   untrusted text cells. Store raw bank/invoice evidence privately, not in Git or CI artifacts.
6. Freeze a versioned close and record preparer/reviewer timestamps. If there is no separate
   reviewer, label that limitation. Late payments/invoices or corrections append adjustments
   to the current period or formally reopen/reissue a prior version per approved policy; never
   silently alter an already-issued report. The UI shows the close version/as-of timestamp.
7. Supply the accountant with mapped exports and reconciliation evidence. Reconcile the
   accountant's posting adjustments back to the subledger without rewriting source receipts.

For example, a pass paid in December for December–January service, a gateway payout in
January, a January refund and a December AI invoice paid in January have different date
dimensions. Keep each dimension; the approved policy determines accounting recognition.

## 11. Security, privacy, operations and recovery

- Add explicit finance capabilities such as `finance_view`, `billing_support`,
  `payment_verify`, `refund_approve`, `expense_manage`, `close_review` and `finance_export`.
  Current student/content/academic roles do not automatically grant finance access. Use
  a small capability mapping, not a second unbounded role system. Owner assigns grants.
- Enforce payer/order/learner scope and finance capabilities on server APIs and database
  access policies; deny anonymous/browser raw finance-table access. Sensitive actions need
  current authentication and audit. Finance support sees minimal status, not essays or cards.
- Protect browser-authenticated mutations with appropriate same-origin/CSRF controls for
  the actual cookie/session architecture: order creation, payer links, manual verification,
  refunds, expense edits, close/reopen and export generation. Rate-limit sensitive actions.
  Provider webhooks use their own documented verification and are not a reason to exempt
  ordinary billing commands from browser request protections. Test cross-origin forgery.
- Private storage for statements/invoices/receipts, short-lived authorised download URLs,
  file type/size validation, export/download logs and retention decisions. Never store bank
  login credentials, card/CVV, provider keys or raw learner essays in report rows or logs.
- Keep canonical financial IDs/dates/amounts needed for the approved retention obligations;
  separate/minimise contact data, address guardian/deletion requests and restricted evidence
  access with the privacy owner/accountant. No automatic deletion of payment evidence and
  no assumed legal retention period. Recovery must respect later deletion/consent decisions.
- Audit offer publication, linkage verification, manual matching, refunds, complimentary
  grants, expense edits, exports and close/reopen decisions; financial corrections are events.
- Add billing tables, evidence-storage bytes, inbox/outbox/cursors and close/export data to
  [recovery acceptance](../operations/RECOVERY_ROLLBACK_2026_11_19.md). Existing dynamic table restore coverage
  helps, but new production cases need actual populated tests and remote-state reconciliation.
- On incident/restore, hold new checkout and live worker scheduling via real controls;
  fence old leases and reconcile bank/provider charges/refunds and later privacy decisions
  before re-enabling access. An old backup must not reissue a charge, undo a refund or
  recreate expired access. Use compatible application rollback with additive schema retained.
- Alert on pipeline age, authoritative-source outages, unmatched money, paid/access mismatches,
  prolonged unknown refund/checkout, unusual costs and broken exports. Name operator and backup.

## 12. Test and acceptance matrix

| Area | Required evidence before production |
| --- | --- |
| Payer/learner | Own versus outsider order/receipt; revoked or unverified linkage; payer not guardian; one payer/two learners; support/finance versus academic/content roles |
| Catalogue | Client price tampering, retired/changed offers, accepted terms, discount/tax precision, one-line invariant, unsellable/unpublished scope |
| Checkout | Duplicate click, concurrent retry, timeout after remote success, restart mid-create, unknown remote reference; one charge/attempt identity |
| Confirmation | Forged/missing verification, wrong merchant/account/environment/currency/amount, card authorisation only, duplicate/changed-delivery metadata, out-of-order/delayed events; same transaction grants once |
| Transfer matching | Exact, under/over/partial/split amounts, duplicate/reordered bank imports, unknown/ambiguous reference, wrong recipient, bank reversal; screenshot alone grants nothing |
| Lifecycle | Paid after expiry, hold/fulfil/refund policy, blocked learner, coverage boundary, renewal concurrency, same-plan schedule, overlap, quota farming, free-beta migration and in-flight save/AI policy |
| Reversals | Requested/failed/pending/confirmed refunds, timeout recovery, reversal before paid, late paid after refund/dispute, refund of one of several grants, partial refund recorded without invented automation |
| Atomicity/recovery | Crash between inbox/payment/grant/outbox, duplicate workers, database rollback, lost response, PITR with later real charge/refund; replay gives no duplicate money/access/email |
| Financial reports | Known fixture totals across plan versions, duplicate joins, active/purchasing distinction, complementary/test exclusion, zero denominators, tax/discount definitions and calendar boundary |
| Costs | Reservation release, charged failed calls/retries, credits, invoice-vs-estimate reconciliation, multiple currencies/rounding, shared allocation/residual, nonproduction/test segregation, billable production shadow costs retained and delayed ingestion |
| Close/reconciliation | Multiple payments per payout, fees/net differences, direct-bank credits, mismatched/unapplied money, late events/invoices, open items, frozen/reopened report/export versions |
| Privacy/security | Server authorisation, browser-command CSRF/origin checks and rate limits, raw-table denial, private file/download/export audit, formula injection, secret-safe errors, quota/access enforcement on direct API calls |
| Hosted business acceptance | Actual selected rail, authenticated parent/learner journey, observed activation and recovery latency, controlled authorised purchase/refund and bank payout/statement reconciliation, owner sign-off |

Deterministic unit/repository tests cover state and arithmetic, real PostgreSQL tests cover
locks/transactions/RLS/replay/close snapshots, selected provider/bank sandbox cases verify the
adapter, and authenticated browser/API tests verify identities and customer states. Then
observe the actual authorised production transaction and payout; sandbox success cannot
prove merchant activation or bank settlement. No fabricated human approvals or real money
without the owner's separate authorisation.

Exit for automatic paid pilot: eligible confirmed payment activates once; unconfirmed/forged/
mismatched payment activates none; exception/support path works; refunds and expiries follow
the agreed policy; actual bank/collector balances reconcile; required finance reports and
cost evidence exist; recovery/security checks pass; release owner personally records go/no-go.
Payment automatically fulfils an accepted sale; it never replaces academic release approval.

## 13. Execution packages, owners and revised workload

These packages are proposed for post-finals execution, **not new completed priorities**.
Use a small issue/PR per testable slice, shared migration ownership and isolated builder
worktrees. Keep one integration coordinator and do not run builders against each other's
mutable database. Coding subscriptions support implementation sessions, not finance/reviewer
decisions or external bank/merchant approvals.

| ID | Package and proposed owner | AI-assisted focused engineering allowance | Exit evidence |
| --- | --- | ---: | --- |
| B0 | Decision register, capability spike and one selected sandbox; William + business owner, agent research/spec support | 6–12 h | Real bank/gateway capabilities and terms; offer/identity/accounting decisions recorded or blocked |
| B1 | Provider-independent billing core: verified payer links, offer/order/attempt contracts, production entitlement enforcement and capture interfaces; builder A | 18–30 h | Owned server-priced order, test trusted observation grants once, direct API enforcement and migration/upgrade tests |
| B2 | One automated rail, notification inbox, checkout/status UI, outbox and missed-confirmation recovery; builder A | 22–40 h | Selected sandbox end-to-end, authenticated confirmation, timeout/replay/restart and measured grant latency |
| B3 | Refund state, settlement/bank matching, exception tools and private diagnostics; builder A/finance reviewer | 14–26 h | Known gross/fee/net/payout matches, refund confirmation and ambiguous-bank handling, operator/recovery tests |
| B4 | Usage/expense/FX facts, founder dashboard/exports and monthly-close workflow; builder B, William/accountant reviewing definitions | 20–36 h | Fixture totals tie out; tutor/essay ingestion reconciles; provisional close/export can be replayed/versioned |
| B5 | Full integration/security/recovery, authoritative paid-readiness adapter, hosted selected-rail and business acceptance; integration owner + business tester | 12–22 h | Exact candidate evidence, controlled authorised transaction/refund, bank reconciliation and personal go/no-go |
| **Envelope** | **One selected automated collection route plus minimal finance operations** | **92–166 h** | External activation, review and observation time additional |

These are preliminary estimates, not measured CTO hours or an agency quote. B4 may require
splitting out an additional reporting iteration if invoice imports/allocations prove complex.
Direct-bank APIs may require materially different contracts/certification work and external
lead time: re-estimate B0/B2/B3 from actual bank requirements. A manual route has a different
engineering/ongoing-staff cost and service promise; do not price it using automated-route hours.

The old W5 allowance (38–64 h) and launch totals are historical baseline estimates. The
92–166 h envelope overlaps W5 and parts of W3/W6/W7, so **do not add it wholesale** to the old
259–431 h total. It also includes newly explicit finance/reporting/close work that the old
total did not fully cover. On 28–30 November break remaining issues down, credit only verified
completed work and remove overlaps; on 6 December publish the updated combined remaining
hours and review/external critical path. Until then the original overall totals are not a
current estimate for this expanded scope. Do not silently assign all finance work to the
CTO's existing 30–40 hours without moving other commitments or adding a delivery lane.

## 14. Calendar after 28 November — best-case benchmark

| Window | Technical lane | Business/finance lane | Gate / slip response |
| --- | --- | --- | --- |
| 28–30 Nov | B0; refresh candidate, design IDs/states/API and migration ownership. Begin B1 only against written decisions. | Confirm collecting entity, bank/gateway feasibility, named finance operator/accountant, prices/service/renewal/refund/link policies and budget. | Route still undecided is recorded, not assumed; common core can proceed without live activation. |
| 1–6 Dec | B1 and cost-event/expense capture from B4 in parallel with merchant/bank setup. | Submit documents, obtain API access/fees/activation expectations; approve metric, FX and recognition policy. | By 6 Dec: demonstrate actual sandbox/API access and reforecast combined project workload. No reliable rail means paid date at risk. |
| 7–13 Dec | B2 vertical slice; basic plan/sales/cost reports; start B3 reversal/reconciliation. | Observe parent-to-learner purchase/hold/refund cases; validate offer wording and actual supplier-cost sample. | Sandbox confirmation unlocks correct learner once; unknown/duplicate event recovery works. |
| 14–18 Dec | Finish B3 and minimum B4 reports/exports; freeze billing contracts and test migrations/security/restore. | Approve support/exceptions, customer terms, access and close policy. | Do not sell without trusted confirmation or explicitly approved manual process and capacity. |
| 19–22 Dec | B5 founder/friendly alpha, controlled real purchase/refund only when separately authorised and merchant active; reconcile actual payout when available. | Named tester/finance owner witnesses evidence; support and incident backup ready. | Real settlement observation can outlast the window; do not declare it verified in advance. |
| 23 Dec–5 Jan | Free invited beta retains required all-subject/league/live-essay scope; capture real production costs, monitor limits/quality. | Review cohort usage, price adequacy and holiday support. Prepare provisional December expense/close in early January. | Keep meaningful beta duration and real league rollover; missing billing does not turn free access into an unapproved paid sale. |
| 6–10 Jan target | Paid pilot only after beta and billing gates; enable selected offers for the agreed cohort. | Owner records go/no-go and checks first real families/settlement/refunds. | Move date if any mandatory subject/provider/review/payment/support gate is missing. |
| First 3–5 business days after Jan end, provisional | Produce January reconciliation and close from actual invoice/bank data; revise after accountant review. | Inspect margins, high-usage accounts, refunds, unmatched money and actual cash. | Missing invoices/settlement stay flagged; no automatic false finalisation. |

This is an optimistic benchmark within the existing launch target, not an assertion that the
new work fits automatically. Human subject review, GAT/essay/league integration and live
provider calibration remain parallel mandatory workstreams, with scarce CTO attention.
Reforecast on 6 December using accepted throughput and confirmed external lead times.

## 15. Primary references and revalidation

Checked for design on 24 November 2026; these describe capabilities, not merchant acceptance
or a vendor selection. Recheck the exact chosen API/version, signatures, status semantics,
rate limits, privacy terms, prices and merchant activation during B0.

- [Midtrans notifications](https://docs.midtrans.com/docs/https-notification-webhooks): authenticated payment status updates and status recovery. Use the selected API's exact verification; legacy and newer banking APIs need not use the same signature scheme.
- [Midtrans post-payment handling](https://docs.midtrans.com/docs/handle-after-payment): notifications and authoritative status retrieval.
- [Midtrans manual payment/invoicing](https://docs.midtrans.com/docs/invoicing): payments outside provider processing require their own confirmation/reconciliation workflow.
- [Midtrans reporting operations](https://docs.midtrans.com/docs/transactions-page-reporting-operations): transaction/export and refund operations; actual payout evidence still needs reconciliation.
- [Xendit Payments API events](https://docs.xendit.co/docs/payments-api-webhooks): distinguishes authorisation, capture and refund events.
- [Xendit webhook handling](https://docs.xendit.co/v1/docs/handling-webhooks) and [delayed confirmations](https://docs.xendit.co/docs/delayed-webhooks/): asynchronous delivery/recovery considerations; instant confirmation is not universal.
- [IFRS 15 overview](https://www.ifrs.org/issued-standards/list-of-standards/ifrs-15-revenue-from-contracts-with-customers/): general revenue/service-obligation distinction; accountant determines the applicable Indonesian framework and actual treatment.

Implementation starts only when William resumes/authorises the relevant work after finals.
No human decision, financial approval, merchant setup or production activation is recorded by
writing this plan. Update the handoff and human checklist as decisions and evidence become real.
