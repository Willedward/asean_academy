# Priority 10 — fake payment and access foundation

Implemented locally on 17 November 2026. This completes the explicitly authorised
**fake-gateway preparation slice**, not W5 payment launch acceptance. No real money,
merchant connection, published price, learner access change or approval is involved.

## Scope and entry points

- `services/learning_api/src/learning_api/payment_contracts.py`: explicit synthetic
  offers and notification schema; strict whole-rupiah integers and IDR currency.
- `fake_payment_gateway.py`: zero-network HMAC signing/verification and in-memory
  simulated provider history for missing-notification reconciliation.
- `payment_repository.py`: disabled-by-default `FakePaymentRepository`; caller must
  explicitly set `allow_development=True`. No existing application route imports it.
- Migration `202611170058_fake_payment_foundation.sql`: four isolated `payment_test_*`
  tables with RLS and browser-role privileges revoked. No offers/orders/access seeded.

The fake notification format is our own test protocol. It does **not** implement
Stripe, Xendit, Midtrans or another provider's signing or checkout conventions.
No checkout URL or redirect grants access, and no card information is accepted.
The default API schema floor remains unchanged because existing routes do not use this module.

## Implemented behaviour

| Concern | Synthetic behaviour |
| --- | --- |
| Price | Trusted code registers an immutable versioned offer. Checkout accepts its key, not a caller-supplied price. Amounts are whole IDR, with no cents conversion. |
| Identity | Separate payer and learner UUIDs. Order lookup is payer-scoped. A future HTTP adapter must derive the payer from authentication and verify the payer–learner relationship. These methods are trusted server interfaces. |
| Checkout retries | `(payer_id, idempotency_key)` is unique. Concurrent identical calls return one order; changing learner or offer under that key fails. Different keys deliberately represent separate purchases. |
| Notification verification | Exact raw bytes must pass HMAC verification, strict schema, provider/reference/order/amount/currency checks and timestamp checks. Unknown or mismatched orders cannot create access. |
| Replay | Immutable receipt identity and raw-body hash. Same event is acknowledged without mutation; different bytes under the same ID fail. This also covers cross-order replay. |
| Atomicity | Receipt, order state and entitlement grant/revocation commit in one database transaction. Exceptions roll everything back. Row locks serialise updates to an order. |
| Access | Only the designated learner receives the offer's capabilities. Start is the provider's original payment timestamp; end is start plus the pinned duration, exclusive. Expired passes fail closed. |
| Refund/dispute | Full refunds or disputes revoke immediately when received. A reversal received before payment also prevents a delayed payment from granting access. Partial refunds are rejected by the full-order amount check. |
| Multiple passes | Independent order-scoped grants overlap; they do not stack durations. Refunding one does not revoke another valid pass. No upgrade/renewal/subscription behaviour is implied. |
| Reconciliation | Replays up to 100 signed notifications from fake provider history through the same handler. Original settlement time is retained; late delivery cannot restart access duration. No settlement/bank reconciliation is implemented. |
| Privacy | Stored events contain IDs, state, timestamps, source and hash, not raw provider payloads, contact details, cards or essays. Order representations omit payer identity. |

The fixture price `12345` and one-hour access duration are arbitrary test values,
not business decisions. `maths`, `english`, `gat`, `tutor` and `essay` are coarse
capabilities only; they do not define subject routes, quotas or model spending limits.

## State and timing policy to revisit before live integration

Orders start `pending`. Nonpayment events can mark them `failed`, `expired` or
`cancelled`. An authenticated payment confirmation can supersede these checkout
outcomes: a closed checkout is not proof that money was never received. `paid`
cannot regress to a pending/failure state. `refunded` and `disputed` are terminal
in this slice; there is no automatic dispute reinstatement.

The original `checkout_expires_at` is returned with a computed `checkout_expired`
flag. No expiration scheduler is installed; provider expiration notifications may
persist `expired`. An overdue pending order grants nothing regardless.

Payment events must be between order creation and the database's current time
(the injected clock exists solely for deterministic tests). A second settlement
timestamp for an already-paid order is rejected for investigation rather than
extending its pass. A duplicate receipt returns its historical resulting state;
call `order()` for the current state after subsequent refund events.

The fake provider history is process-local; database orders, receipts and access
are durable across repository/process restarts. A lost response after commit is
safe to retry with the same event or checkout key. Do not create fresh keys merely
because a response was lost.

`has_test_access()` checks synthetic grants only and **must not** be wired into
production authorisation. The existing API does not read these tables. These
development tables restrict account deletion while test orders refer to a user;
use disposable synthetic users/databases. Production retention, deletion,
anonymisation and financial-record obligations need a separately agreed design.

## Verification

Passed locally:

- 11 contract tests: strict prices/policy/capabilities, malformed/oversized/forged
  notifications, signing-key isolation and disabled-by-default repository access.
- 20 PostgreSQL tests: concurrent checkout/event replay, payer and learner isolation,
  access scope/expiry, four unpaid states, late settlement, refund/dispute ordering,
  overlapping passes, payment/refund races, missing notifications, durable replay,
  timestamp and cross-order conflicts, atomic grant and refund rollback, immutable
  offers and browser-role denial.
- Four populated-database upgrade/import regressions, including migration 58.
- Normal bootstrap applied migration 58 and verified existing Maths/English content.
- API lint, formatting, migration-safety and diff checks passed.

Run from the repository root (PostgreSQL requires a disposable instance with
`CREATE DATABASE`; each test creates and drops its own `payment_test_*` database):

```sh
uv run --project services/learning_api --locked pytest -q \
  services/learning_api/tests/test_fake_payment_contracts.py
TEST_DATABASE_URL='<disposable PostgreSQL URL>' \
  uv run --project services/learning_api --locked pytest -q \
  services/learning_api/tests/test_fake_payment_postgres.py \
  services/learning_api/tests/test_content_upgrade_postgres.py
```

Existing CI unit and PostgreSQL jobs discover these tests automatically. This turn
ran targeted checks; the last full API-suite result remains Priority 9's baseline.

## Remaining W5 work

1. Confirm merchant/provider, actual prices/durations, guardian/payer relationship,
   capability/quota mapping, refund/dispute/renewal rules and data-retention policy.
2. Implement the selected provider's hosted checkout, credentials, idempotent remote
   creation/recovery and documented webhook verification. Keep its events and live
   grants separate from all fake evidence; do not relabel synthetic orders as paid.
3. Add authenticated routes and server access enforcement on every protected learner,
   solution, tutor and essay operation, with quotas and existing safety/release gates.
4. Implement real provider-status reconciliation, bounded retries/scheduling, audit
   and operational alerts, settlement reporting, refunds and support workflows.
5. Build checkout/pending/failure/expiry UI and receipts. Test provider sandbox
   asynchronous payments, cards/3DS, ownership/IDOR, amount/currency conversion and
   exact webhook replay semantics. A browser success page is never proof of payment.
6. Complete authorised hosted purchase/refund and settlement rehearsals and the paid
   release gates. No launch approval follows from these synthetic tests.
