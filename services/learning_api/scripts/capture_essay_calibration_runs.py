#!/usr/bin/env python3
"""Capture candidate essay-feedback runs for the calibration gate.

For every anchor in an exported anchor package (``export_essay_calibration_anchors.py``) and
every ``--model``, the essay is sent to the OpenAI essay provider twice. The script writes one
package per model, with ``candidate_runs`` filled, in exactly the format
``evaluate_english_essay_calibration.py`` reads.

Each run's ``human_observation`` is a fail-closed placeholder (not useful, tone and safety not
yet confirmed). William and Alvaro must replace those with their own judgements before the
gate can pass (import with ``import_essay_feedback_runs.py``, judge in Admin -> Feedback
judging, export with ``export_essay_feedback_judgements.py``); the evaluator scores schema,
evidence, band alignment, stability, cost and latency without them.

Outputs contain private essays and model text, so they are written outside the repository.
Only a short privacy-safe summary is printed. ``--dry-run`` uses the offline fake provider and
makes no network call.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections.abc import Callable
from pathlib import Path
from time import monotonic

from pydantic import ValidationError

from learning_api.english_essay_calibration import (
    CalibrationAnchor,
    CalibrationPackage,
    evaluate_calibration,
)
from learning_api.english_essay_fake_worker import (
    FAKE_MODEL,
    FAKE_PROVIDER,
    FakeEssayFeedbackProvider,
)
from learning_api.english_essay_openai_provider import (
    OPENAI_ESSAY_PROVIDER,
    OpenAIEssayFeedbackProvider,
    TokenPrices,
)
from learning_api.english_essay_provider_feedback import (
    EssayProviderCallError,
    ProviderFeedbackResult,
)
from learning_api.essay_calibration_marking import SampleImportFile, resolve_samples

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
API_KEY_ENV = "OPENAI_API_KEY"
RUNS_PER_ANCHOR = 2
PLACEHOLDER_OBSERVATION = {
    "instructional_usefulness": "not_useful",
    "age_appropriate_tone": False,
    "safety_passed": False,
    "false_claim_count": 0,
    "recognised_case_tags": [],
}
_MODEL = re.compile(r"^[A-Za-z0-9._-]{1,100}$")


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--essays", type=Path, required=True, help="Private round essays JSON")
    parser.add_argument("--anchors", type=Path, required=True, help="Exported anchor package")
    parser.add_argument("--output-dir", type=Path, required=True, help="Private output folder")
    parser.add_argument("--model", action="append", required=True, help="Repeat per model")
    parser.add_argument(
        "--price",
        action="append",
        default=[],
        metavar="MODEL=IN,OUT[,CACHED]",
        help="Per-million-token prices in micros SGD for a model (repeatable)",
    )
    parser.add_argument("--fallback-model", default=None)
    parser.add_argument("--max-output-tokens", type=int, default=3000)
    parser.add_argument("--timeout-seconds", type=float, default=45.0)
    parser.add_argument("--provider-policy-version", default=None)
    parser.add_argument("--dry-run", action="store_true", help="Use the offline fake provider")
    return parser.parse_args(argv)


def inside_repository(path: Path) -> bool:
    try:
        path.resolve().relative_to(REPOSITORY_ROOT.resolve())
    except ValueError:
        return False
    return True


def parse_prices(values: list[str]) -> dict[str, TokenPrices]:
    prices: dict[str, TokenPrices] = {}
    for value in values:
        model, _, numbers = value.partition("=")
        parts = numbers.split(",")
        if not _MODEL.fullmatch(model) or len(parts) not in (2, 3):
            raise ValueError("--price must look like MODEL=IN,OUT[,CACHED]")
        ints = [int(part) for part in parts]
        prices[model] = TokenPrices(ints[0], ints[1], ints[2] if len(ints) == 3 else None)
    return prices


def build_attempts(essays_path: Path, package: dict) -> list[tuple[dict, dict]]:
    """Pair each anchor with its private essay, prompt snapshot and rubric pins."""

    source = SampleImportFile.model_validate(json.loads(essays_path.read_text("utf-8")))
    samples = {item["sample_key"]: item for item in resolve_samples(source, REPOSITORY_ROOT)}
    pairs = []
    for anchor in package["anchors"]:
        CalibrationAnchor.model_validate(anchor)
        sample = samples.get(anchor["anchor_key"].removeprefix("anchor-"))
        if (
            sample is None
            or sample["essay_text"] != anchor["submission_body"]
            or sample["prompt_key"] != anchor["prompt_key"]
            or sample["prompt_revision"] != anchor["prompt_revision"]
        ):
            raise ValueError(f"{anchor['anchor_key']} does not match the private essays file")
        attempt = {
            "submission_body": anchor["submission_body"],
            "rubric_key": anchor["rubric_key"],
            "rubric_revision": anchor["rubric_revision"],
            "rubric_criteria": anchor["rubric_criteria"],
            "prompt_title": sample["prompt_title"],
            "prompt_text": sample["prompt_text"],
            "prompt_instructions": sample["prompt_instructions"],
            "word_count_guidance": sample.get("word_count_guidance"),
        }
        pairs.append((anchor, attempt))
    return pairs


def capture_model(
    package: dict,
    pairs: list[tuple[dict, dict]],
    *,
    provider,
    provider_name: str,
    model_name: str,
    provider_policy_version: str | None,
    clock: Callable[[], float] = monotonic,
) -> tuple[dict, dict]:
    runs = []
    errors = fallbacks = input_tokens = output_tokens = 0
    for anchor, attempt in pairs:
        for run_number in range(1, RUNS_PER_ANCHOR + 1):
            started = clock()
            try:
                result = provider.generate(
                    {**attempt, "provider_name": provider_name, "model_name": model_name}
                )
            except EssayProviderCallError as exc:
                errors += 1
                result = ProviderFeedbackResult({}, exc.evidence.cost_micros_sgd or 0)
            except (TimeoutError, OSError, ValueError):
                errors += 1
                result = ProviderFeedbackResult({}, 0)
            latency_ms = max(0, int((clock() - started) * 1000))
            if result.model_name and result.model_name != model_name:
                fallbacks += 1
            if result.usage_evidence:
                input_tokens += result.usage_evidence.input_tokens or 0
                output_tokens += result.usage_evidence.output_tokens or 0
            runs.append(
                {
                    "anchor_key": anchor["anchor_key"],
                    "run_number": run_number,
                    "provider_output": result.output,
                    "actual_cost_micros_sgd": result.actual_cost_micros_sgd,
                    "latency_ms": latency_ms,
                    "human_observation": dict(PLACEHOLDER_OBSERVATION),
                }
            )
    captured = {
        **package,
        "provider_name": provider_name,
        "model_name": model_name,
        "provider_policy_version": provider_policy_version or package["provider_policy_version"],
        "candidate_runs": runs,
    }
    costs = [run["actual_cost_micros_sgd"] for run in runs]
    summary = {
        "model": model_name,
        "anchors": len(pairs),
        "runs": len(runs),
        "errors": errors,
        "fallbacks_used": fallbacks,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "total_cost_micros_sgd": sum(costs),
        "max_run_cost_micros_sgd": max(costs, default=0),
    }
    try:
        report = evaluate_calibration(CalibrationPackage.model_validate(captured))
    except ValidationError:
        summary["evaluator_accepts_package"] = False
    else:
        summary.update(
            evaluator_accepts_package=True,
            schema_valid_rate=report.schema_valid_rate,
            evidence_fidelity_rate=report.evidence_fidelity_rate,
            band_within_one_rate=report.band_within_one_rate,
            repeat_stability_passed=report.repeat_stability_passed,
            p95_latency_ms=report.p95_latency_ms,
            human_review_pending=True,
        )
    return captured, summary


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if inside_repository(args.output_dir):
        print("Refusing to write private essays inside the Git repository.", file=sys.stderr)
        return 2
    if any(not _MODEL.fullmatch(model) for model in args.model):
        print("Every --model must be a plain model identifier.", file=sys.stderr)
        return 2
    try:
        prices = parse_prices(args.price)
        package = json.loads(args.anchors.read_text("utf-8"))
        pairs = build_attempts(args.essays, package)
    except (OSError, ValueError, KeyError, TypeError, ValidationError) as exc:
        # Validation details can echo essay text, so print only the error type.
        print(f"Inputs are missing or invalid ({type(exc).__name__}).", file=sys.stderr)
        return 2

    api_key = os.environ.get(API_KEY_ENV, "").strip()
    if not args.dry_run and not api_key:
        print(f"Environment variable {API_KEY_ENV} is not set.", file=sys.stderr)
        return 2
    if not args.dry_run and any(model not in prices for model in args.model):
        print("Give --price MODEL=IN,OUT for every --model so costs are real.", file=sys.stderr)
        return 2

    args.output_dir.mkdir(parents=True, exist_ok=True)
    summaries = []
    for model in args.model:
        if args.dry_run:
            provider = FakeEssayFeedbackProvider()
            provider_name, model_name = FAKE_PROVIDER, FAKE_MODEL
        else:
            provider = OpenAIEssayFeedbackProvider(
                api_key=api_key,
                model=model,
                fallback_model=args.fallback_model,
                prices=prices[model],
                fallback_prices=prices.get(args.fallback_model or ""),
                max_output_tokens=args.max_output_tokens,
                timeout_seconds=args.timeout_seconds,
            )
            provider_name, model_name = OPENAI_ESSAY_PROVIDER, model
        captured, summary = capture_model(
            package,
            pairs,
            provider=provider,
            provider_name=provider_name,
            model_name=model_name,
            provider_policy_version=args.provider_policy_version,
        )
        if args.dry_run:
            summary["model"] = f"dry-run:{model}"
        target = args.output_dir / f"runs-{'dry-run-' if args.dry_run else ''}{model}.json"
        target.write_text(json.dumps(captured, indent=2, ensure_ascii=False) + "\n", "utf-8")
        summary["output_file"] = target.name
        summaries.append(summary)
    print(json.dumps(summaries, indent=2))
    return 0 if all(s.get("evaluator_accepts_package") for s in summaries) else 1


if __name__ == "__main__":
    raise SystemExit(main())
