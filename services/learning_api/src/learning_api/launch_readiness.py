"""Read-only cross-subject planning evidence; never grants release or content approval."""

from __future__ import annotations

import hashlib
import json
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path

from question_bank.english_validation import validate_english_foundation
from question_bank.validation import validate_catalogue

from .beta_release import BetaReleaseRequirements, source_checks
from .course_catalogue import CourseCatalogue
from .launch_readiness_adapters import collect_database, collect_runtime

# These are verifier gaps, not claims that a feature cannot exist. Replace each with
# a tested authoritative adapter when available; file presence is never evidence.
PENDING_CHECKS = (
    (
        "maths.release_evidence",
        "Maths",
        "CTO + Maths reviewers",
        "Run the existing beta_release_gate against the exact deployed candidate: database hashes, "
        "human approvals, protected diagnostics and hosted/operator checks must all pass.",
    ),
    (
        "english.release_evidence",
        "English",
        "CTO + English reviewers",
        "Verify the selected route, imported hashes, academic/editorial decisions, published "
        "revisions and protected baseline/endline/mock isolation in the deployed database.",
    ),
    (
        "gat.release_evidence",
        "GAT",
        "CTO + GAT reviewer",
        "Supply an approved blueprint, validated/reviewed/published inventory, deterministic "
        "sessions and scoring, persistence, diagnostic isolation and hosted learner evidence.",
    ),
    (
        "essay.live_release",
        "Essay marking",
        "CTO + English educator + privacy owner",
        "Verify the actual provider/runner and learner flow, current calibration and privacy "
        "decisions, explicit academic-admin release, consent enforcement, quotas and recovery.",
    ),
    (
        "leagues.release_evidence",
        "Leagues",
        "CTO",
        "Verify persistent idempotent XP, opt-in/pseudonyms, opt-out, weekly rollover, "
        "timezone boundaries and access controls on the candidate.",
    ),
    (
        "tutor.release_evidence",
        "Tutor",
        "CTO + safeguarding owner",
        "Verify hosted tutoring, learner access, safety, provider failure handling and cost caps.",
    ),
    (
        "platform.hosted_acceptance",
        "Platform",
        "CTO",
        "Verify exact web/API/schema identities, Google sign-in and invitations, cross-subject "
        "journeys, access controls, accessibility, load and error recovery.",
    ),
    (
        "operations.release_evidence",
        "Operations",
        "CTO + release owner",
        "Record candidate-bound restore/rollback rehearsal, monitoring, support and incident "
        "owners, cohort limits, content/schema freeze and human go/no-go.",
    ),
)
PAYMENT_CHECK = (
    "payments.release_evidence",
    "Payments",
    "CTO + business owner",
    "Verify merchant activation, orders, signed/idempotent webhooks, learner entitlements, "
    "failed/pending payments, refunds/revocations, settlement and payer support.",
)


def _check(check_id, area, status, owner, action, **details):
    return dict(
        id=check_id, area=area, status=status, owner=owner, next_action=action, details=details
    )


def content_fingerprint(root: Path) -> dict:
    """Hash authored JSON and supported asset bytes/paths, including dirty changes.

    Excludes generated reviewer packets. Never emits source bodies or answers.
    This is a content identity, not a Git/code/deployment identity.
    """
    digest = hashlib.sha256()
    count = 0
    for path in sorted((root / "backend_resources").rglob("*")):
        if (
            not path.is_file()
            or path.suffix.lower() not in {".json", ".svg", ".png", ".webp"}
            or "review_packets" in path.parts
        ):
            continue
        if path.is_symlink():
            raise OSError("Authored evidence must not follow symlinks")
        digest.update(path.relative_to(root).as_posix().encode() + b"\0")
        digest.update(hashlib.sha256(path.read_bytes()).digest())
        count += 1
    return {
        "sha256": digest.hexdigest(),
        "file_count": count,
        "scope": "backend_resources JSON/SVG/PNG/WebP excluding review_packets",
    }


def maths_source(root: Path) -> tuple[list[dict], dict]:
    checks, snapshot = source_checks(
        CourseCatalogue(root, allow_drafts=True), BetaReleaseRequirements()
    )
    result = [
        _check(
            "maths." + check.check_id,
            "Maths",
            "pass" if check.passed else "blocked",
            "CTO + Maths reviewers",
            "Authored inventory volume check (not review approval)."
            if check.check_id == "source.question_volume"
            else check.summary,
            **check.details,
        )
        for check in checks
    ]
    banks = validate_catalogue(
        root / "backend_resources/question_bank/g3_math",
        root / "backend_resources/syllabi/g3_math/v1/catalogue.json",
        strict_geometry=True,
    )
    statuses = dict(Counter(question.status for question in banks.questions))
    result.append(
        _check(
            "maths.source.all_banks",
            "Maths",
            "pass" if banks.valid and banks.questions else "blocked",
            "CTO",
            "Validate all banks, including protected diagnostics, with strict geometry.",
            errors=len(banks.errors),
            warnings=len(banks.warnings),
            issue_codes=dict(Counter(issue.code for issue in banks.issues)),
        )
    )
    result.append(
        _check(
            "maths.source.all_question_publication",
            "Maths",
            "pass"
            if banks.questions and all(q.status == "published" for q in banks.questions)
            else "blocked",
            "Maths reviewers",
            "Complete review/publication of learning and diagnostic "
            "questions through the sanctioned workflow.",
            statuses=statuses,
        )
    )
    snapshot.update(
        all_bank_questions=len(banks.questions),
        banks=len(banks.banks),
        all_question_statuses=statuses,
    )
    return result, snapshot


def english_source(root: Path, route: str) -> tuple[list[dict], dict]:
    report = validate_english_foundation(root / "backend_resources/english/v1")
    groups = {
        name: getattr(report, name)
        for name in ("lessons", "questions", "passages", "forms", "essay_prompts", "essay_rubrics")
    }
    statuses = {
        name: dict(Counter(item.status for item in items)) for name, items in groups.items()
    }
    published = (
        report.valid
        and report.catalogue is not None
        and report.catalogue.status == "published"
        and all(
            items and all(item.status == "published" for item in items) for items in groups.values()
        )
    )
    route_keys = report.catalogue.route_lesson_keys(route) if report.catalogue else []
    authored = {lesson.stable_key for lesson in report.lessons}
    route_complete = bool(route_keys) and set(route_keys).issubset(authored)
    checks = [
        _check(
            "english.source.validation",
            "English",
            "pass" if report.valid else "blocked",
            "CTO",
            "English foundation contracts validate."
            if report.valid
            else "Fix English foundation validation errors before review/release.",
            errors=len(report.errors),
            warnings=len(report.warnings),
            issue_codes=dict(Counter(issue.code for issue in report.issues)),
        ),
        _check(
            "english.source.route",
            "English",
            "pass" if route_complete else "blocked",
            "CTO + English educator",
            "Verify the requested route has every authored lesson.",
            route=route,
            required=len(route_keys),
            authored=len(set(route_keys) & authored),
        ),
        _check(
            "english.source.publication",
            "English",
            "pass" if published else "blocked",
            "English reviewers",
            "Complete human review and sanctioned publication. "
            "This conservative check covers the full catalogue; route choice does not "
            "authorise exposure of unapproved content.",
            statuses=statuses,
        ),
    ]
    snapshot = {name: len(items) for name, items in groups.items()}
    snapshot.update(
        scored_parts=sum(len(q.parts) for q in report.questions),
        modules=len(report.catalogue.modules) if report.catalogue else 0,
        route=route,
        statuses=statuses,
    )
    return checks, snapshot


def build_report(
    root: Path,
    *,
    stage: str,
    english_route: str,
    commit: str,
    repository_clean: bool,
    candidate_commit: str | None = None,
    database_url: str | None = None,
    api_base_url: str | None = None,
    expected_environment: str | None = None,
    max_age_seconds: int = 300,
    candidate_probe=None,
    clock=lambda: datetime.now(UTC),
) -> dict:
    if stage not in {"free_beta", "paid_pilot"}:
        raise ValueError("Unknown launch stage")
    if english_route not in {"full", "core", "sprint"}:
        raise ValueError("Unknown English route")
    if type(max_age_seconds) is not int or not 1 <= max_age_seconds <= 3600:
        raise ValueError("Evidence age must be between 1 and 3600 seconds")
    started = clock()
    candidate_commit = commit if candidate_commit is None else candidate_commit
    try:
        fingerprint = content_fingerprint(root)
    except OSError:
        fingerprint = None
    checks = [
        _check(
            "candidate.clean_commit",
            "Candidate",
            "pass"
            if repository_clean
            and len(commit) == 40
            and all(c in "0123456789abcdef" for c in commit)
            else "blocked",
            "CTO",
            "Bind release evidence to a clean exact Git commit.",
        )
    ]
    checks.append(
        _check(
            "candidate.exact_commit",
            "Candidate",
            "pass"
            if candidate_commit == commit
            and len(commit) == 40
            and all(c in "0123456789abcdef" for c in commit)
            else "blocked",
            "CTO",
            "Use the exact checked-out 40-character candidate SHA; prefixes do not match.",
        )
    )
    snapshots = {}
    for subject, collect in (
        ("maths", lambda: maths_source(root)),
        ("english", lambda: english_source(root, english_route)),
    ):
        try:
            subject_checks, snapshots[subject] = collect()
            checks.extend(subject_checks)
        except Exception as exc:
            # Continue the other subject and fail closed without leaking source/answers.
            checks.append(
                _check(
                    subject + ".source.validation",
                    subject.title(),
                    "blocked",
                    "CTO",
                    "Source inspection failed; run the subject validator.",
                    error_type=type(exc).__name__,
                )
            )
    observations = {}
    if database_url:
        try:
            database_evidence, observations["database"] = collect_database(
                database_url,
                CourseCatalogue(root, allow_drafts=True),
                clock=clock,
            )
            checks.extend(database_evidence)
        except Exception as error:
            checks.append(
                _check(
                    "database.connection",
                    "Platform",
                    "blocked",
                    "CTO",
                    "Collect a current read-only database snapshot from the intended environment.",
                    error_type=type(error).__name__,
                )
            )
    if api_base_url:
        try:
            api_checks, observations["api"] = collect_runtime(
                api_base_url,
                candidate_commit,
                expected_environment,
                max_age_seconds=max_age_seconds,
                clock=clock,
            )
            checks.extend(api_checks)
        except Exception as error:
            checks.append(
                _check(
                    "candidate.api_identity",
                    "Platform",
                    "blocked",
                    "CTO",
                    "Probe uncached health/readiness for the exact candidate and environment.",
                    error_type=type(error).__name__,
                )
            )
    else:
        checks.append(
            _check(
                "candidate.api_identity",
                "Platform",
                "unverified",
                "CTO",
                "Observe the API's exact candidate, current database readiness and environment directly.",
            )
        )
    by_id = {check["id"]: check for check in checks}
    pending = PENDING_CHECKS + ((PAYMENT_CHECK,) if stage == "paid_pilot" else ())
    for check_id, area, owner, action in pending:
        if database_url and check_id in {"maths.release_evidence", "english.release_evidence"}:
            required = [
                "database.schema",
                "database.imported_content",
                "database.current_revisions",
                "database.protected_access",
            ]
            required += (
                [
                    "maths.database.all_question_hashes",
                    "maths.database.human_approvals",
                    "maths.database.diagnostic_isolation",
                    "maths.database.diagnostic_plan",
                ]
                if check_id.startswith("maths")
                else [
                    "english.database.human_approvals",
                    "english.database.review_coverage",
                    "english.database.assessment_isolation",
                ]
            )
            passed = all(by_id.get(key, {}).get("status") == "pass" for key in required)
            checks.append(
                _check(
                    check_id,
                    area,
                    "pass" if passed else "blocked",
                    owner,
                    "All named database release prerequisites must pass; hosted/manual release remains separate.",
                    required_checks=required,
                )
            )
            continue
        checks.append(
            _check(
                check_id,
                area,
                "unverified",
                owner,
                action,
                reason="No authoritative evidence adapter in this report yet.",
            )
        )
    try:
        unchanged = fingerprint is not None and content_fingerprint(root) == fingerprint
        ending_commit, ending_clean = (
            candidate_probe() if candidate_probe else (commit, repository_clean)
        )
        unchanged = unchanged and ending_commit == commit and ending_clean == repository_clean
    except Exception:
        unchanged = False
    checks.append(
        _check(
            "candidate.stable_snapshot",
            "Candidate",
            "pass" if unchanged else "blocked",
            "CTO",
            "Keep the checkout, source bytes and candidate identity stable throughout collection.",
        )
    )
    finished = clock()
    fresh = 0 <= (finished - started).total_seconds() <= max_age_seconds
    for snapshot in observations.values():
        rows = snapshot.get("observations", [snapshot])
        for row in rows:
            try:
                at = datetime.fromisoformat(row["observed_at"])
                fresh = (
                    fresh
                    and at.tzinfo is not None
                    and -30 <= (finished - at).total_seconds() <= max_age_seconds
                )
            except (KeyError, TypeError, ValueError):
                fresh = False
    checks.append(
        _check(
            "candidate.fresh_observations",
            "Candidate",
            "pass" if fresh else "blocked",
            "CTO",
            "Regenerate observations within the bounded freshness window; future observations fail closed.",
            max_age_seconds=max_age_seconds,
        )
    )
    blockers = [check["id"] for check in checks if check["status"] != "pass"]
    return {
        "schema_version": "2.0.0",
        "generated_at": finished.isoformat(),
        "kind": "launch_readiness_planning_report",
        "release_authorized": False,
        "status": "blocked" if blockers else "source_checks_passed",
        "stage": stage,
        "commit": commit,
        "candidate_commit": candidate_commit,
        "repository_clean": repository_clean,
        "content_fingerprint": fingerprint,
        "observations": {
            "candidate_commit": candidate_commit,
            "content_sha256": fingerprint["sha256"] if fingerprint else None,
            "started_at": started.isoformat(),
            "finished_at": finished.isoformat(),
            **observations,
        },
        "snapshots": snapshots,
        "checks": checks,
        "blockers": blockers,
        "limits": "Read-only named source/database/API observations only. Missing adapters, "
        "human decisions, live providers, web/OAuth acceptance and operational sign-off remain "
        "separate blockers. This report cannot authorise a release.",
    }


def report_markdown(report: dict) -> str:
    def cell(value):
        return str(value).replace("|", "\\|").replace("\n", " ")

    lines = [
        "# Cross-subject launch readiness",
        "",
        f"**Status:** {report['status']} · **Stage:** {report['stage']}",
        f"**Commit:** `{report['commit']}` · **Clean tree:** {report['repository_clean']}",
        f"**Requested candidate:** `{report['candidate_commit']}`",
        f"**Generated:** {report['generated_at']}",
        "",
        report["limits"],
        "",
        "`pass` means only the named automated check passed. `unverified` blocks release.",
        "",
        "| Check | Status | Owner | Finding / next action |",
        "| --- | --- | --- | --- |",
    ]
    for check in report["checks"]:
        lines.append(
            "| "
            + " | ".join(cell(check[key]) for key in ("id", "status", "owner", "next_action"))
            + " |"
        )
    lines.extend(
        [
            "",
            "## Source inventory",
            "",
            "```json",
            json.dumps(report["snapshots"], indent=2),
            "```",
            "",
            "## Content identity",
            "",
            "```json",
            json.dumps(report["content_fingerprint"], indent=2),
            "```",
            "",
        ]
    )
    return "\n".join(lines)
