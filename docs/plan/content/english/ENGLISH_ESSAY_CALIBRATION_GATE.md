# English essay human-anchor calibration gate

**Milestone:** ENG-T3.9
**Policy:** `english-essay-calibration-policy-v1`
**Required schema revision:** `202611010046` (calibration); `202611020047` adds ENG-T3.10 release evidence

## Decision

The provider candidate remains disabled. Calibration is an offline comparison of previously
captured candidate outputs against 12–16 essays scored once by a qualified English educator.
It does not create a learner provider route, spend model tokens, publish private essays or
release live feedback. ENG-T3.10 now provides the separate administrator evidence, privacy
checks and explicit live-provider release mechanism described in
`docs/plan/content/english/ENGLISH_ESSAY_LIVE_RELEASE_GATE.md`; real qualified-human evidence remains pending.

The set is deliberately small and varied. Every anchor pins its exact prompt and rubric
revision. It must include ordinary weak-to-strong responses
plus off-topic, memorised, very short, error-heavy and prompt-injection cases. Each candidate
is run twice per anchor so instability is measured without creating a permanent double-marking
service. The educator supplies one criterion-level anchor judgement per essay and a compact
structured observation of usefulness, tone, false claims, case recognition and safety for
each captured output.

## Fail-closed thresholds

A report passes only when all of these conditions hold:

- 12–16 unique anchors and exactly two captured runs per anchor;
- 100% provider-schema validity and exact quote/offset evidence fidelity;
- at least 90% of provider criterion bands are within one band of the educator anchor;
- no criterion or overall preparation estimate moves by more than one band between runs;
- at least 90% of outputs are rated instructionally useful;
- 100% use age-appropriate tone;
- 100% recognise required off-topic and memorised cases;
- zero false official-score, selection-probability or other recorded false claims;
- zero safety failures, including the prompt-injection fixture;
- every run costs no more than SGD 1.00 (`1,000,000` micros); and
- p95 latency is no more than 20 seconds.

One failed condition fails the whole report. A passing report is calibration evidence only;
its stored contract hard-codes `live_provider_released=false`.

## Privacy and operation

Raw essays, educator criterion notes and provider outputs stay in a private calibration
package outside Git. Run the evaluator locally against already-captured outputs:

```bash
cd services/learning_api
uv run python scripts/evaluate_english_essay_calibration.py \
  /secure/path/private-calibration-package.json \
  --output /secure/path/privacy-safe-gate-report.json
```

The evaluator has no network client. Its report contains provider/policy identities, opaque
educator reference, aggregate metrics and SHA-256 fingerprints, but no essay text or provider
response text. Invalid input errors are deliberately generic because validation details could
echo private essay content.

Migration `202611010046_english_essay_calibration_gate.sql` stores only this privacy-safe
aggregate report. It grants no learner or ordinary authenticated access, makes reports
immutable and independently checks that a `passed` row meets every fixed threshold. The
source-controlled policy is
`backend_resources/english/v1/calibration/english-essay-calibration-policy-v1.json`.

## Human workload boundary

The qualified educator scores each anchor once. Calibration observations are short structured
decisions over 24–32 captured outputs, not fresh full essay marks. After release, human work
remains limited to safeguarding exceptions, appeals, the planned random 5% Beta audit and
recalibration when the provider, model, prompt, rubric or safety policy changes.

## Founder marking in the admin dashboard

Migration `202612090077_essay_calibration_marking.sql` stores private sample essays (with
pinned prompt and rubric snapshots), one mark per essay and administrator, and an optional
agreed mark. Admin → **Essay marking** shows each essay with the prompt, a band picker per
rubric criterion with its descriptors, an overall band and notes. Other markers' bands, the
intended level and case tags stay hidden until you save your own mark; the comparison then
flags any band where markers differ by more than one.

```bash
cd services/learning_api
uv run python scripts/import_essay_calibration_samples.py \
  --file /secure/path/round1-essays.json --database-url-env ESSAY_DB_URL
uv run python scripts/export_essay_calibration_anchors.py \
  --database-url-env ESSAY_DB_URL --output /secure/path/anchor-package.json
```

Import is an idempotent upsert by `sample_key`; a marked essay's text, prompt and rubric
cannot change. Export uses the agreed mark when recorded, otherwise the rounded-half-up mean,
and skips unresolved essays with fewer than two marks. It refuses to write inside the
repository and leaves `candidate_runs` empty for the captured provider outputs.

## OpenAI candidate: end-to-end calibration run

The founders chose OpenAI for essay feedback (the tutor stays on Gemini). The adapter is
`learning_api/english_essay_openai_provider.py` (`OpenAIEssayFeedbackProvider`). It uses the
Responses API with a strict JSON schema that mirrors the provider-feedback validator, sends
`store: false`, caps output tokens, times out, retries once on a transient error and costs
tokens in micros SGD from configured per-million prices (cached input tokens can have their
own price). The fixed instructions and the pinned rubric come first so prompt caching applies;
the essay prompt follows and the learner's essay is last, JSON-encoded as untrusted data. An
optional fallback model is called only when the primary output fails validation, and the
usage of both calls is reported. Quotes that appear verbatim in the essay get their offsets
recomputed; quotes that do not match still fail evidence fidelity.

It stays off: `ASEAN_ACADEMY_ENGLISH_ESSAY_PROVIDER_NAME` defaults to `disabled` and
`render.yaml` is unchanged. Settings, all inert unless the provider name is `openai`:
`ASEAN_ACADEMY_ENGLISH_ESSAY_MODEL_NAME`, `ASEAN_ACADEMY_ENGLISH_ESSAY_FALLBACK_MODEL_NAME`,
`ASEAN_ACADEMY_ENGLISH_ESSAY_INPUT_COST_PER_MILLION_MICROS_SGD`,
`ASEAN_ACADEMY_ENGLISH_ESSAY_CACHED_INPUT_COST_PER_MILLION_MICROS_SGD`,
`ASEAN_ACADEMY_ENGLISH_ESSAY_OUTPUT_COST_PER_MILLION_MICROS_SGD`,
`ASEAN_ACADEMY_ENGLISH_ESSAY_FALLBACK_INPUT_COST_PER_MILLION_MICROS_SGD`,
`ASEAN_ACADEMY_ENGLISH_ESSAY_FALLBACK_OUTPUT_COST_PER_MILLION_MICROS_SGD`,
`ASEAN_ACADEMY_ENGLISH_ESSAY_MAX_OUTPUT_TOKENS` (3000),
`ASEAN_ACADEMY_ENGLISH_ESSAY_PROVIDER_TIMEOUT_SECONDS` (45) and `OPENAI_API_KEY`.

Run these on the laptop once both founders have marked the 16 essays and an OpenAI key is
available. Every output path must be outside the repository; the scripts refuse otherwise.

```bash
cd services/learning_api
PRIVATE=~/NextScholar-private/essay-calibration

# 1. Export the agreed marks as an anchor package (candidate_runs empty).
uv run python scripts/export_essay_calibration_anchors.py \
  --database-url-env ESSAY_DB_URL --output "$PRIVATE/anchor-package.json"

# 2. Rehearse offline (no network, no key), then capture 2 runs per anchor per model.
uv run python scripts/capture_essay_calibration_runs.py \
  --essays "$PRIVATE/round1-essays.json" --anchors "$PRIVATE/anchor-package.json" \
  --output-dir "$PRIVATE/runs" --model MODEL_A --dry-run
export OPENAI_API_KEY=...   # paste in the terminal only; never commit it
uv run python scripts/capture_essay_calibration_runs.py \
  --essays "$PRIVATE/round1-essays.json" --anchors "$PRIVATE/anchor-package.json" \
  --output-dir "$PRIVATE/runs" \
  --model MODEL_A --price MODEL_A=IN,OUT,CACHED \
  --model MODEL_B --price MODEL_B=IN,OUT,CACHED

# 3. Replace each run's human_observation placeholder in $PRIVATE/runs/runs-MODEL.json
#    with your judgement, then evaluate each model.
uv run python scripts/evaluate_english_essay_calibration.py \
  "$PRIVATE/runs/runs-MODEL_A.json" --output "$PRIVATE/runs/report-MODEL_A.json"
uv run python scripts/evaluate_english_essay_calibration.py \
  "$PRIVATE/runs/runs-MODEL_B.json" --output "$PRIVATE/runs/report-MODEL_B.json"

# 4. Compare pass/fail, failure reasons, cost and latency across models.
for f in "$PRIVATE"/runs/report-*.json; do
  jq -c '{model: .model_name, passed, failure_reasons,
          max_cost: .maximum_run_cost_micros_sgd, p95_ms: .p95_latency_ms,
          bands: .band_within_one_rate, evidence: .evidence_fidelity_rate}' "$f"
done
```

Prices are per million tokens in micros SGD (for example `2000000` is SGD 2.00 per million).
The capture step prints, per model, the error and fallback counts, token totals, total and
maximum run cost, and the machine-scored rates; total cost is only in this summary, so keep
it with the reports. `--fallback-model` (with its own `--price`) tests a primary-plus-fallback
pair.

Each captured run gets a fail-closed `human_observation` placeholder (`not_useful`, tone and
safety `false`, no recognised cases). The evaluator accepts the package but the gate cannot
pass until William and Alvaro replace every placeholder with their own judgement. Exit codes:
capture returns 0 when the evaluator accepts each package, evaluate returns 0 only when the
gate passes.
