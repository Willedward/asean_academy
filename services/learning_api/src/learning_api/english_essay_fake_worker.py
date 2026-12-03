"""Bounded offline worker for the fake provider scope only. Makes no network calls."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal
from uuid import uuid4

from .english_essay_provider_feedback import (
    PROVIDER_FEEDBACK_DISCLAIMER,
    PROVIDER_FEEDBACK_SCHEMA_VERSION,
    ProviderFeedbackResult,
    process_claimed_provider_feedback_attempt,
)

FAKE_PROVIDER = "development-fake"
FAKE_MODEL = "deterministic-fake-v1"
FakeScenario = Literal["success", "timeout", "malformed", "evidence_mismatch"]


@dataclass(frozen=True)
class FakeEssayFeedbackProvider:
    scenario: FakeScenario = "success"

    def generate(self, attempt: dict) -> ProviderFeedbackResult:
        if (attempt["provider_name"], attempt["model_name"]) != (FAKE_PROVIDER, FAKE_MODEL):
            raise ValueError("The fake provider cannot process a different provider/model identity")
        if self.scenario == "timeout":
            raise TimeoutError("Synthetic provider timeout")
        if self.scenario == "malformed":
            return ProviderFeedbackResult({"invalid": True}, 0)
        if self.scenario not in {"success", "evidence_mismatch"}:
            raise ValueError("Unknown fake scenario")
        body = attempt["submission_body"]
        start = len(body) - len(body.lstrip())
        quote = body[start : start + min(80, len(body) - start)]
        span = {"quote": quote, "start": start, "end": start + len(quote)}
        if self.scenario == "evidence_mismatch":
            span["quote"] = "Synthetic text not found at these offsets."
        output = {
            "schema_version": PROVIDER_FEEDBACK_SCHEMA_VERSION,
            "rubric_key": attempt["rubric_key"],
            "rubric_revision": attempt["rubric_revision"],
            "preparation_estimate": "developing",
            "criterion_feedback": [
                {
                    "criterion_key": c["criterion_key"],
                    "criterion_title": c["title"],
                    "preparation_level": 3,
                    "evidence_spans": [dict(span)],
                    "what_works": "Development fixture: the pipeline received this criterion.",
                    "next_step": "Use this output only to test validation and delivery.",
                }
                for c in attempt["rubric_criteria"]
            ],
            "overall_summary": "Development fake provider output. No educational assessment was performed.",
            "strengths": ["The deterministic development pipeline produced structured data."],
            "priorities": [
                "Verify the immutable evidence offsets.",
                "Verify queue and allowance transitions.",
            ],
            "revision_task": "Test the feedback delivery workflow in a disposable environment.",
            "transfer_goal": "Replace this fake only after real-provider acceptance and release checks.",
            "learner_disclaimer": PROVIDER_FEEDBACK_DISCLAIMER,
        }
        return ProviderFeedbackResult(output, 0)


def run_fake_batch(
    repository, *, max_jobs: int = 10, lease_seconds: int = 60, scenario: FakeScenario = "success"
) -> dict:
    if type(max_jobs) is not int or not 1 <= max_jobs <= 100:
        raise ValueError("Batch must contain 1–100 attempts")
    if type(lease_seconds) is not int or not 1 <= lease_seconds <= 300:
        raise ValueError("Lease must be 1–300 seconds")
    if scenario not in {"success", "timeout", "malformed", "evidence_mismatch"}:
        raise ValueError("Unknown fake scenario")
    request_id = "fake-worker:" + uuid4().hex
    counts = {
        "provider": FAKE_PROVIDER,
        "model": FAKE_MODEL,
        "recovered": repository.recover_expired(
            provider_name=FAKE_PROVIDER,
            model_name=FAKE_MODEL,
            limit=max_jobs,
            request_id=request_id,
        ),
        "claimed": 0,
        "succeeded": 0,
        "failed": 0,
    }
    for _ in range(max_jobs):
        claimed = repository.claim_next(
            provider_name=FAKE_PROVIDER,
            model_name=FAKE_MODEL,
            worker_id=request_id,
            lease_seconds=lease_seconds,
        )
        if claimed is None:
            break
        counts["claimed"] += 1
        succeeded = process_claimed_provider_feedback_attempt(
            repository, claimed, provider=FakeEssayFeedbackProvider(scenario), request_id=request_id
        )
        counts["succeeded" if succeeded else "failed"] += 1
    return counts
