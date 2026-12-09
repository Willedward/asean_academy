import json
from datetime import UTC, datetime

from question_bank.review_readiness import (
    LEARNER_VISIBLE_CODENAME,
    BatchReadiness,
    ReadinessFinding,
    ReviewReadinessReport,
    _open_content_findings,
    audit_review_readiness,
    readiness_markdown,
    write_readiness_report,
)


def test_learner_visible_codename_pattern():
    assert LEARNER_VISIBLE_CODENAME.search("Golden Reed Bay — Kite festival: checking")
    assert not LEARNER_VISIBLE_CODENAME.search("Checking an equation by substitution")


def test_repository_readiness_audit_is_report_only_and_evidence_backed(
    repository_root, tmp_path
):
    report = audit_review_readiness(
        repository_root / "backend_resources/question_bank/g3_math",
        repository_root / "backend_resources/syllabi/g3_math/v1/catalogue.json",
        repository_root / "backend_resources/question_bank/authoring/batch-claims-v1.json",
        repository_root=repository_root,
        worklist_path=repository_root / "docs/plan/CONTENT_FIX_LEDGER.json",
        now=datetime(2026, 11, 6, tzinfo=UTC),
    )

    assert report.valid
    bank = repository_root / "backend_resources/question_bank/g3_math"
    learning_manifests = {path.stem for path in bank.glob("*/*/v1/batches/*.json")}
    assert {batch.batch_id for batch in report.batches} == learning_manifests
    assert all("diagnostic" not in batch.batch_id for batch in report.batches)

    assert all(batch.packet_status == "current" for batch in report.batches)
    # Any batch being worked on carries a claim, so test one that is ready and unclaimed now.
    ready_batch = next(
        batch for batch in report.batches if batch.state == "ready" and batch.active_claim is None
    )
    assert ready_batch.packet_status == "current"

    write_readiness_report(report, tmp_path)
    payload = json.loads((tmp_path / "report.json").read_text())
    assert payload["ready_count"] == len(report.ready_batches)
    assert payload["pending_asset_count"] == sum(
        len(batch.pending_asset_keys) for batch in report.batches
    )
    assert "records no Mathematics or editorial approval" in (
        tmp_path / "summary.md"
    ).read_text()


def test_readiness_markdown_separates_ready_and_blocked_batches():
    report = ReviewReadinessReport(
        generated_at="2026-11-06T00:00:00+00:00",
        batches=[
            BatchReadiness(
                batch_id="g3-sec1-n1-b001",
                bank_key="g3-sec1-n1-v1",
                school_level="secondary_1",
                topic_code="N1",
                manifest_status="ready_for_review",
                question_count=21,
                packet_status="current",
                state="ready",
            ),
            BatchReadiness(
                batch_id="g3-sec2-n6-b001",
                bank_key="g3-sec2-n6-v1",
                school_level="secondary_2",
                topic_code="N6",
                manifest_status="ready_for_review",
                question_count=26,
                packet_status="stale",
                state="blocked",
                blockers=[
                    ReadinessFinding(
                        "stale_packet_questions",
                        "questions.json",
                        "Packet questions no longer match source.",
                    )
                ],
            ),
        ],
    )

    page = readiness_markdown(report)

    assert "Ready for assignment: 1" in page
    assert "`g3-sec1-n1-b001`" in page
    assert "`g3-sec2-n6-b001` | blocked | stale" in page
    assert "approval" in page


def test_open_content_findings_use_explicit_unresolved_statuses(tmp_path):
    worklist = tmp_path / "worklist.json"
    worklist.write_text(
        json.dumps(
            {
                "records": [
                    {
                        "id": "CFL-001",
                        "category_rank": 1,
                        "status": "confirmed",
                        "batches": ["g3-sec1-n1-b001"],
                    },
                    {
                        "id": "CFL-002",
                        "category_rank": 2,
                        "status": "open",
                        "batches": ["g3-sec1-n1-b001"],
                    },
                    {
                        "id": "CFL-003",
                        "category_rank": 3,
                        "status": "needs_checker_config",
                        "batches": ["g3-sec1-n1-b002"],
                    },
                    {
                        "id": "CFL-004",
                        "category_rank": 4,
                        "status": "open",
                        "batches": ["g3-sec1-n1-b003"],
                    },
                ]
            }
        )
    )

    findings = _open_content_findings(worklist)

    assert [item["id"] for item in findings["g3-sec1-n1-b001"]] == ["CFL-002"]
    assert [item["id"] for item in findings["g3-sec1-n1-b002"]] == ["CFL-003"]
    assert "g3-sec1-n1-b003" not in findings


def test_open_content_findings_skip_batches_the_ledger_records_as_fixed(tmp_path):
    worklist = tmp_path / "worklist.json"
    worklist.write_text(
        json.dumps(
            {
                "records": [
                    {
                        "id": "CFL-005",
                        "category_rank": 3,
                        "status": "needs_checker_config",
                        "batches": ["g3-sec1-n1-b001", "g3-sec1-n1-b002"],
                        "resolution": {"batches": ["g3-sec1-n1-b001"]},
                    },
                ]
            }
        )
    )

    findings = _open_content_findings(worklist)

    assert list(findings) == ["g3-sec1-n1-b002"]

