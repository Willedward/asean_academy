# Preparation follow-up 7 — durable AI call and cost evidence

Implemented on **26 November 2026**, with final verification and handoff on **27 November 2026**
(Asia/Singapore), explicitly authorised during the finals pause.
This extends [follow-up 2's cost extraction](AI_USAGE_COST_EXTRACTION_2026_11_25.md) and the
[B4 finance groundwork](BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md). It does not select a
payment provider, approve pricing or turn on live essay marking.

## Problem and resulting behaviour

A tutor generation can make several HTTP attempts under one allowance reservation. Previously,
only the final reservation valuation survived. Essay validation/provider failures released the
learner allowance, potentially losing evidence of a supplier charge. Reservations measure access
and budget; they cannot reliably identify each supplier call.

Every instrumented dispatch now commits a private call row **before** invoking the provider.
Each HTTP retry receives its own UUID and a link to its predecessor. Receipt writes occur before
quota settlement or content validation. A successful provider response with invalid learner output
therefore retains its usage even when no tutor/essay feedback can be delivered.

A timeout, process crash or missing usage leaves the supplier cost **unknown**, represented by
null, rather than asserting zero. A crash after the intent insert but before sending bytes is also
unknown: local evidence cannot prove whether the supplier received the request. No recovery task
automatically replays these intents.

## Schema and integration

Apply additive migration **`202611260062_ai_provider_call_receipts.sql`** before this API or worker.
The API schema floor is now `202611260062` (63 migration files, including revision 000).
Existing migrations and historical records are unchanged; no historical calls are invented.

| Component | Contract |
| --- | --- |
| `ai_provider_calls` | Immutable dispatch UUID, owning learner and reservation, essay attempt where applicable, retry parent, actual adapter provider/model, routing policy, configured input/output prices per million tokens in integer micro-SGD, database start timestamp |
| `ai_provider_call_receipts` | Append-only observations with a stable evidence key, optional supplier response identifier, token counts, integer micro-SGD valuation, quality, outcome and database observation timestamp |
| Reconciliation | An observation may explicitly supersede a previous observation for the same call. Identical key/payload replays return the original receipt. Conflicting replay, competing successors and cross-call replacement fail. This is a trusted repository contract, with no new public endpoint or operator permission. |
| Tutor | Gemini/OpenAI adapters record each physical HTTP attempt, including retries. Returned usage is saved before structured-output validation. Synthetic/custom providers use one generation boundary; any future custom adapter with internal retries must instrument each dispatch. |
| Essay | The existing candidate worker records one dispatch per active owned lease/attempt. Usage on malformed output and typed provider failures survives allowance release. Stale workers and duplicate dispatches are denied before generation. |
| Privacy | Tables have RLS enabled and no public/anon/authenticated access. Service-role grants allow read/insert only. No prompts, learner messages, essay text, credentials, raw provider responses or exception bodies enter receipts. |
| Erasure | Both tables participate in account-deletion preview counts/freshness and cascade with sanctioned account erasure. Direct evidence editing/deletion remains blocked. This preserves the existing erasure contract; it is not a new finance retention policy. |

Configured token valuations are estimates using the adapter's configured prices, not supplier
invoices. The database verifies that these estimates match the stored token counts and price
snapshot. Other trusted adapter valuations are labelled `provider_estimate`. Zero-cost fixtures
are labelled `synthetic`; unknown usage remains `unknown`. These labels describe evidence quality,
not whether an invoice has been paid. Learner quotas retain their existing success/release and
conservative-failure semantics; the receipt ledger does not change entitlements or hard caps.

The two existing HTTP adapters preserve a bounded allowlisted response identifier when present:
OpenAI's response `id` and Gemini's `responseId`. These are returned-response identifiers, not
proof of invoice identity or a captured HTTP request header. See the official
[OpenAI response reference](https://developers.openai.com/api/reference/resources/responses/methods/retrieve)
and [Gemini response reference](https://ai.google.dev/api/generate-content#GenerateContentResponse).
No provider was contacted during testing; all transport fixtures were synthetic.

## Reporting and replay

The private local export is now **`ai-execution-valuation-v2`**. For an instrumented reservation,
per-dispatch facts replace the reservation proxy; the report never adds both. Older uninstrumented
reservations remain explicitly labelled proxies. Unknown dispatches are included as facts with
null cost and counted separately in each group's `unknown_cost_facts`; a partial known subtotal
must not be treated as complete spending.

Dispatch facts use their immutable **start timestamp** for period attribution; legacy proxies keep
reservation completion time. The report states this mixed basis explicitly. An observation received
later can change the valuation of an earlier dispatch/month, so rerun that period to reconcile it;
there is no automatic month close, backfill watermark or historical as-of reconstruction. A source
reservation with a dispatch in another month cannot reappear as a fallback proxy in the completion
month. Report identity incorporates source namespace/environment and dispatch UUID.

Multiple calls sharing a supplier response identifier remain separate dispatch records, but their
ambiguous costs are withheld from totals and flagged for reconciliation, including collisions with
calls outside the selected period. This deliberately avoids guessing whether two returned IDs
represent a duplicate response or two billable executions. Later evidence appends retain the prior
observations. Reports remain `supplier_billing_complete: false` and `release_authorized: false`.

The existing local-only CLI, read-only transaction, unfiltered-source permission checks, private
file modes, overwrite refusal and CSV formula defenses still apply. JSON/CSV now include the
allowlisted dispatch/receipt identity and valuation quality. CLI summary uses `execution_facts`
instead of `valued_reservations`, because some facts are unknown or separate retry dispatches.

## Failure and operational contract

- Failure to persist dispatch intent prevents the provider call. Failure to persist an observation
  does not trigger another provider call; the durable intent remains available for reconciliation.
- A crash after a receipt commits but before quota settlement leaves usable cost evidence even
  if the learner reservation is still open. Budget and supplier evidence must be reconciled
  separately; do not infer a second cost from an allowance repair.
- Tutor's existing bounded retry policy is unchanged. Each uncertain prior attempt is retained;
  successful retry does not erase or declare the earlier attempt free.
- Essay currently permits one dispatch per attempt. A duplicate active attempt does not release
  another worker's allowance. Expired leases follow the existing failure/recovery path without
  calling the provider. The future real essay adapter must supply usage on charge-bearing failures
  through `EssayProviderCallError` and must not hide internal retries behind one attempt.
- Keep these tables when rolling application code back. Older code will create uninstrumented
  operations, which reports can only show as legacy proxies; do not claim complete coverage.

## Validation

Local verification passed:

- **505 API unit tests** and **158 PostgreSQL integration tests**, including populated-database
  upgrades and account-erasure regressions. The full unit run overlapped the final focused fixes;
  the final focused run below verifies the changed receipt/provider paths after those fixes.
- **86 final focused unit cases** covering receipts, report precedence, tutor providers/service,
  essay usage validation, retries and recovery. All provider transports were simulated.
- **62 operations/restart-evidence tests**, Python lint, migration-safety and whitespace checks.
- The structural restart audit passes with the new report registered. Its overall status remains
  blocked by historical browser/startup evidence and missing fresh launch observations; these
  are expected candidate-refresh work, not release approval. During editing it also correctly
  flagged the dirty checkout. No historical evidence dates or hashes were rewritten.

The PostgreSQL fixtures prove concurrent same-key replay, conflicting append refusal,
unknown-to-estimated reconciliation, immutable evidence, owned sources, price consistency,
client denial, service-role writes, deletion preview counts and account erasure. They also
prove that stale/duplicate essay workers do not dispatch again. The first targeted run exposed
an expired-worker return-value compatibility issue, which was corrected and passed in the combined
run. Cost-report expectations were updated for explicit unknown facts and the v2 CLI summary.

The disposable test database was removed and the local PostgreSQL cluster stopped.

This is backend verification. No browser suite, live provider call, hosted migration, deployment,
actual content approval, payment activation or invoice reconciliation was performed.

## Remaining scope

Live-provider acceptance, real essay network implementation and supervision, supplier invoices and
credits, cached/reasoning-token price details, finance retention/access policy, evaluation-lab and
connection-probe capture, real additional shadow-call integration, plan attribution, FX, cash and
monthly financial close remain future work. No real-provider charges, approvals or release evidence
were generated. This preparation does not complete B4 or the paid-pilot finance workflow.

The proposed follow-ups remain **8: GAT administration coverage; 9: test-mode GAT API/learner flow;
10: test-mode leagues/streaks integration; 11: essay job orchestration**. These are a new follow-up
sequence, separate from the earlier completed preparation priorities 1–17. Only follow-up 7 was
authorised in this turn; the other proposals need an explicit request before execution.
