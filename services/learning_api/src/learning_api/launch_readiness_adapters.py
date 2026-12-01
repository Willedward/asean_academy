"""Read-only database and live API observations for an exact launch candidate.

These adapters verify named technical facts. They never grant release, create
approvals, read learner answers, or accept a caller-supplied evidence JSON file.
"""

from __future__ import annotations

import json
from collections import Counter
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import uuid4

import psycopg
from psycopg import IsolationLevel
from psycopg.rows import dict_row
from question_bank.diagnostic_plan import validate_diagnostic_plan
from question_bank.diagnostic_repository import (
    DIAGNOSTIC_ANCHOR_COURSE_KEY,
    FORM_INSTRUCTIONS,
    _form_hash,
)
from question_bank.repository import content_hash

from .beta_release import BetaReleaseRequirements, evaluate_diagnostics
from .config import REQUIRED_SCHEMA_REVISION
from .content_review import catalogue_review_items, verify_release_workflow
from .content_sync import check_content

# Keep staging available to existing report callers. Hosted NextScholar APIs
# identify their staging deployment as preview in both health responses.
OBSERVABLE_ENVIRONMENTS = ("development", "test", "preview", "staging", "production")


def check(check_id, area, passed, action, **details):
    return dict(
        id=check_id,
        area=area,
        status="pass" if passed else "blocked",
        owner="CTO + subject/release owners",
        next_action=action,
        details=details,
    )


def collect_database(url, catalogue, *, clock=lambda: datetime.now(UTC)):
    checks = []
    snapshot = {}
    with psycopg.connect(
        url, connect_timeout=5, prepare_threshold=None, row_factory=dict_row
    ) as connection:
        connection.read_only = True
        connection.isolation_level = IsolationLevel.REPEATABLE_READ
        connection.execute("select set_config('statement_timeout','5000',true)")
        state = connection.execute(
            "select current_setting('transaction_read_only') as readonly, clock_timestamp() as observed_at"
        ).fetchone()
        snapshot = {
            "observed_at": state["observed_at"].isoformat(),
            "read_only": state["readonly"] == "on",
        }
        checks.append(
            check(
                "database.read_only_snapshot",
                "Platform",
                snapshot["read_only"],
                "Collect all database evidence in a read-only repeatable-read snapshot.",
            )
        )

        def run(check_id, area, action, collect):
            try:
                # A missing optional table must not abort the remaining observations.
                with connection.transaction():
                    passed, details = collect()
                checks.append(check(check_id, area, passed, action, **details))
            except Exception as error:
                checks.append(check(check_id, area, False, action, error_type=type(error).__name__))

        def schema():
            expected = {
                path.name.split("_", 1)[0]
                for path in (catalogue.repository_root / "supabase/migrations").glob("*.sql")
            }
            actual = {
                r["version"]
                for r in connection.execute(
                    "select version from supabase_migrations.schema_migrations"
                ).fetchall()
            }
            missing, unexpected = expected - actual, actual - expected
            return (
                bool(expected) and not missing and not unexpected,
                {
                    "required_api_revision": REQUIRED_SCHEMA_REVISION,
                    "candidate_migrations": len(expected),
                    "missing": len(missing),
                    "unexpected": len(unexpected),
                },
            )

        run(
            "database.schema",
            "Platform",
            "Apply and verify the candidate's exact migration chain.",
            schema,
        )
        run(
            "database.imported_content",
            "Platform",
            "Import the exact Maths/English source snapshots.",
            lambda: (True, check_content(connection, catalogue)),
        )

        def current_revisions():
            expected = {
                ("course", report.course.stable_key): report.course.revision
                for report in catalogue.reports.values()
            }
            expected.update(
                {
                    ("lesson", lesson.stable_key): lesson.revision
                    for report in catalogue.reports.values()
                    for lesson in report.lessons
                }
            )
            expected.update(
                {
                    ("passage", passage.stable_key): passage.revision
                    for passage in catalogue.english_learner_report.passages
                }
            )
            rows = connection.execute(
                """select 'course' as kind,c.course_key as key,v.revision from course_versions v
                join courses c on c.id=v.course_id where v.is_current
                union all select 'lesson',l.lesson_key,v.revision from lesson_versions v
                join course_lessons l on l.id=v.lesson_id where v.is_current
                union all select 'passage',p.stable_key,v.revision from english_passage_versions v
                join english_passages p on p.id=v.passage_id where v.is_current"""
            ).fetchall()
            actual = {(r["kind"], r["key"]): r["revision"] for r in rows}
            mismatches = sum(actual.get(key) != revision for key, revision in expected.items())
            return bool(expected) and not mismatches, {
                "expected": len(expected),
                "mismatches": mismatches,
            }

        run(
            "database.current_revisions",
            "Platform",
            "Require candidate course, lesson and passage revisions to be current for the release freeze.",
            current_revisions,
        )

        def maths_questions():
            roles = {
                bank.blueprint.bank_key: bank.blueprint.bank_role
                for bank in catalogue.review_catalogue_report.banks
                if bank.blueprint
            }
            expected = {
                (q.stable_key, q.revision): (content_hash(q), q.status, roles[q.bank_key])
                for q in catalogue.review_questions
            }
            rows = connection.execute(
                """select q.stable_key,v.revision,v.content_sha256,q.status::text,v.is_current,b.bank_role
                from math_question_versions v join math_questions q on q.id=v.question_id
                join math_question_banks b on b.id=q.bank_id"""
            ).fetchall()
            actual = {(r["stable_key"], r["revision"]): r for r in rows}
            mismatches = sum(
                key not in actual
                or not actual[key]["is_current"]
                or (actual[key]["content_sha256"], actual[key]["status"], actual[key]["bank_role"])
                != value
                for key, value in expected.items()
            )
            extra_published = sum(
                r["is_current"]
                and r["status"] == "published"
                and (r["stable_key"], r["revision"]) not in expected
                for r in rows
            )
            return bool(expected) and not mismatches and not extra_published, {
                "expected": len(expected),
                "mismatches": mismatches,
                "unexpected_published_current": extra_published,
            }

        run(
            "maths.database.all_question_hashes",
            "Maths",
            "Match all current learning and protected diagnostic revisions, hashes and bank roles.",
            maths_questions,
        )

        # The existing workflow is authoritative; no draft-skipping success is accepted.
        try:
            items = catalogue_review_items(catalogue)
        except Exception as error:
            items = []
            checks.append(
                check(
                    "database.review_catalogue",
                    "Platform",
                    False,
                    "Repair review catalogue validation before evaluating approvals.",
                    error_type=type(error).__name__,
                )
            )
        for subject, selected in (
            ("maths", [i for i in items if i.kind in {"course", "lesson", "question"}]),
            ("english", [i for i in items if i.kind.startswith("english_")]),
        ):

            def approvals(selected=selected):
                result = verify_release_workflow(connection, catalogue, items=selected)
                return bool(selected) and result["checked_items"] == len(selected) and all(
                    item.source_status == "published" for item in selected
                ), {"expected_items": len(selected), "checked_items": result["checked_items"]}

            run(
                subject + ".database.human_approvals",
                subject.title(),
                "Require the existing academic/editorial decisions and current publication requests.",
                approvals,
            )

        def diagnostics():
            rows = connection.execute(
                """select f.purpose::text,f.stable_key,f.revision,v.question_id
                from diagnostic_forms f join diagnostic_form_items i on i.form_id=f.id
                join math_question_versions v on v.id=i.question_version_id
                where f.status='published' and f.is_current"""
            ).fetchall()
            allocated = connection.execute(
                """select i.question_id from lesson_question_pool_items i
                join lesson_question_pools p on p.id=i.pool_id
                join unit_versions u on u.id=p.unit_version_id
                join course_versions c on c.id=u.course_version_id where c.is_current
                union select i.question_id from unit_checkpoint_pool_items i
                join unit_checkpoint_pools p on p.id=i.pool_id
                join unit_versions u on u.id=p.unit_version_id
                join course_versions c on c.id=u.course_version_id where c.is_current"""
            ).fetchall()
            result = evaluate_diagnostics(
                rows, {str(r["question_id"]) for r in allocated}, BetaReleaseRequirements()
            )
            # Aggregate-only output: no form keys, question IDs or response/checker data.
            return result.passed, {k: v for k, v in result.details.items() if k != "forms"}

        run(
            "maths.database.diagnostic_isolation",
            "Maths",
            "Require two published, current, disjoint 38-item diagnostic forms outside learning pools.",
            diagnostics,
        )
        run(
            "maths.database.diagnostic_plan",
            "Maths",
            "Match published diagnostic form metadata, question order/revisions, outcome tags and hashes to the candidate plan.",
            lambda: diagnostic_plan_matches(connection, catalogue),
        )

        def english_scope():
            report = catalogue.english_learner_report
            expected = {("english_lesson", i.stable_key) for i in report.lessons}
            expected |= {("english_question", i.stable_key) for i in report.questions}
            expected |= {("english_passage", i.stable_key) for i in report.passages}
            expected |= {
                (
                    "english_checkpoint_form"
                    if i.form_type == "checkpoint"
                    else "english_assessment_form",
                    i.form_key,
                )
                for i in report.forms
            }
            expected |= {("english_essay_prompt", i.stable_key) for i in report.essay_prompts}
            expected |= {("english_essay_rubric", i.stable_key) for i in report.essay_rubrics}
            missing = expected - {(i.kind, i.stable_key) for i in items}
            return not missing and bool(expected), {
                "required_items": len(expected),
                "unsupported_or_uncovered_items": len(missing),
                "uncovered_by_kind": dict(Counter(kind for kind, _ in missing)),
            }

        run(
            "english.database.review_coverage",
            "English",
            "Extend sanctioned human review coverage to all exposed forms, essay prompts and rubrics.",
            english_scope,
        )

        def english_isolation():
            report = catalogue.english_learner_report
            expected = {(q.stable_key, q.revision): q.exposure_pool for q in report.questions}
            rows = connection.execute(
                """select q.stable_key,v.revision,q.exposure_pool,v.is_current
                from english_objective_questions q join english_objective_question_versions v on v.question_id=q.id"""
            ).fetchall()
            actual = {(r["stable_key"], r["revision"]): r for r in rows}
            mismatch = sum(
                key not in actual
                or not actual[key]["is_current"]
                or actual[key]["exposure_pool"] != value
                for key, value in expected.items()
            )
            by_key = {q.stable_key: q for q in report.questions}
            roles = {
                "baseline": "baseline_diagnostic",
                "endline": "endline_diagnostic",
                "endline_reserve": "protected_reserve",
                "checkpoint": "module_checkpoint",
                "mock": "full_mock",
            }
            invalid_forms = sum(
                not f.protected
                or not f.question_keys
                or any(
                    key not in by_key or by_key[key].exposure_pool != roles[f.form_type]
                    for key in f.question_keys
                )
                for f in report.forms
            )
            return bool(expected) and not mismatch and not invalid_forms, {
                "questions": len(expected),
                "pool_mismatches": mismatch,
                "invalid_protected_forms": invalid_forms,
            }

        run(
            "english.database.assessment_isolation",
            "English",
            "Verify source protected forms and their imported current exposure-pool identities.",
            english_isolation,
        )

        def protected_access():
            tables = (
                "math_answer_specs",
                "math_solution_steps",
                "diagnostic_responses",
                "attempts",
                "english_objective_question_versions",
                "english_checkpoint_attempts",
                "english_checkpoint_session_questions",
                "english_diagnostic_attempts",
                "english_diagnostic_session_questions",
                "english_essay_provider_feedback",
                "english_essay_provider_feedback_attempts",
                "gat_question_versions",
                "gat_responses",
                "engagement_completion_outbox",
                "payment_test_events",
            )
            unsafe = missing = 0
            for table in tables:
                oid = connection.execute(
                    "select to_regclass(%s) as oid", ("public." + table,)
                ).fetchone()["oid"]
                if oid is None:
                    missing += 1
                    continue
                for role in ("anon", "authenticated"):
                    unsafe += connection.execute(
                        "select has_any_column_privilege(%s,%s,'SELECT') as allowed",
                        (role, oid),
                    ).fetchone()["allowed"]
            return not unsafe and not missing, {
                "checked_tables": len(tables),
                "missing": missing,
                "unsafe_grants": unsafe,
            }

        run(
            "database.protected_access",
            "Platform",
            "Keep raw answers and unreleased evidence behind the API.",
            protected_access,
        )

        def delivery():
            counts = connection.execute(
                """select count(*) filter(where status='pending') as pending,
                count(*) filter(where status='delivered' and (e.id is null or e.student_id<>o.student_id)) as invalid
                from engagement_completion_outbox o left join engagement_xp_events e on e.id=o.event_id"""
            ).fetchone()
            missing = connection.execute(
                """select count(*) as count from engagement_completion_candidates c
                join engagement_delivery_accounts a on a.student_id=c.student_id
                where a.enabled and c.started_at>=a.activated_at and not exists(
                select 1 from engagement_completion_outbox o where o.student_id=c.student_id
                and o.source_kind=c.source_kind and o.source_id=c.source_id)"""
            ).fetchone()["count"]
            return not counts["pending"] and not counts["invalid"] and not missing, {
                "pending": counts["pending"],
                "invalid_receipts": counts["invalid"],
                "missing_capture": missing,
                "production_policy_verified": False,
            }

        run(
            "leagues.database.delivery_integrity",
            "Leagues",
            "Reconcile pending/missing completion delivery; separately verify production policy and rollover.",
            delivery,
        )
        snapshot["finished_at"] = clock().isoformat()
    return checks, snapshot


def diagnostic_plan_matches(connection, catalogue):
    root = catalogue.repository_root
    plan, issues = validate_diagnostic_plan(
        root / "backend_resources/diagnostics/g3_math/secondary_1_2/v1/plan.json",
        root / "backend_resources/syllabi/g3_math/v1/catalogue.json",
    )
    if plan is None or any(issue.severity == "error" for issue in issues):
        return False, {"plan_valid": False}
    rows = connection.execute(
        """select f.stable_key as form_key,f.revision as form_revision,f.purpose::text,
        f.title,f.instructions,f.estimated_minutes,f.band_policy_version,f.content_sha256 as form_hash,
        c.course_key,cv.revision as course_revision,i.position,i.weight,i.outcome_id,
        q.stable_key,v.revision,v.content_sha256,q.status::text as question_status,v.reviewed_at,
        o.code as outcome_code,o.school_level::text,t.code as topic_code,cur.version_key as curriculum
        from diagnostic_forms f join diagnostic_form_items i on i.form_id=f.id
        join math_question_versions v on v.id=i.question_version_id
        join math_questions q on q.id=v.question_id join syllabus_outcomes o on o.id=i.outcome_id
        join syllabus_topics t on t.id=o.topic_id join curriculum_versions cur on cur.id=t.curriculum_version_id
        join course_versions cv on cv.id=f.course_version_id join courses c on c.id=cv.course_id
        where f.status='published' and f.is_current"""
    ).fetchall()
    expected = {
        (f.stable_key, f.revision, item.position): (f, item) for f in plan.forms for item in f.items
    }
    questions = {
        q.stable_key: {"revision": q.revision, "content_sha256": content_hash(q)}
        for q in catalogue.review_questions
    }
    actual = {(r["form_key"], r["form_revision"], r["position"]): r for r in rows}
    mismatches = len(set(actual) ^ set(expected))
    outcomes = {r["stable_key"]: r["outcome_id"] for r in rows}
    course_revision = catalogue.reports[DIAGNOSTIC_ANCHOR_COURSE_KEY].course.revision
    for key in set(actual) & set(expected):
        row = actual[key]
        form, item = expected[key]
        desired = questions.get(item.stable_key)
        if desired is None or any(
            i.stable_key not in outcomes or i.stable_key not in questions for i in form.items
        ):
            mismatches += 1
            continue
        ok = (
            row["stable_key"] == item.stable_key
            and row["revision"] == desired["revision"]
            and row["content_sha256"] == desired["content_sha256"]
            and row["question_status"] == "published"
            and row["reviewed_at"] is not None
            and row["school_level"] == item.school_level
            and row["topic_code"] == item.topic_code
            and row["outcome_code"] == item.outcome_code
            and row["curriculum"] == plan.curriculum_version
            and row["course_key"] == DIAGNOSTIC_ANCHOR_COURSE_KEY
            and row["course_revision"] == course_revision
            and row["weight"] == 1
            and row["purpose"] == form.purpose
            and row["title"] == form.title
            and row["instructions"] == FORM_INSTRUCTIONS
            and row["estimated_minutes"] == form.estimated_minutes
            and row["band_policy_version"] == form.band_policy_version
            and row["form_hash"] == _form_hash(plan, form, questions, outcomes)
        )
        mismatches += not ok
    return plan.status == "published" and not mismatches and bool(expected), {
        "plan_valid": True,
        "plan_published": plan.status == "published",
        "expected_items": len(expected),
        "mismatches": mismatches,
    }


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch_json(url, nonce):
    request = Request(
        url,
        headers={
            "Cache-Control": "no-cache, no-store",
            "X-Request-ID": nonce,
            "User-Agent": "nextscholar-readiness/2",
        },
    )
    with build_opener(_NoRedirect()).open(request, timeout=5) as response:
        if response.status != 200:
            raise ValueError("Unexpected status")
        data = response.read(262145)
        if len(data) > 262144:
            raise ValueError("Observation is too large")
        return json.loads(data), {k.lower(): v for k, v in response.headers.items()}


def collect_runtime(
    base_url, commit, environment, *, max_age_seconds, clock=lambda: datetime.now(UTC)
):
    """Probe directly; a cached report/file cannot substitute for a current observation."""
    parsed = urlsplit(base_url)
    if (
        parsed.scheme not in {"http", "https"}
        or not parsed.hostname
        or parsed.username
        or parsed.password
        or parsed.query
        or parsed.fragment
        or (parsed.scheme == "http" and parsed.hostname not in {"127.0.0.1", "localhost", "::1"})
    ):
        raise ValueError("Use an HTTPS API origin, or HTTP loopback for local checks")
    if environment not in OBSERVABLE_ENVIRONMENTS:
        raise ValueError("An expected environment is required")
    observations = []
    for path, status in (("health", "ok"), ("ready", "ready")):
        nonce = str(uuid4())
        payload, headers = fetch_json(base_url.rstrip("/") + "/api/v1/" + path, nonce)
        date = parsedate_to_datetime(headers["date"])
        age = (clock() - date).total_seconds()
        if not -30 <= age <= max_age_seconds:
            raise ValueError("Stale or future observation")
        if (
            payload.get("status") != status
            or payload.get("service") != "learning-api"
            or payload.get("environment") != environment
            or payload.get("request_id") != nonce
            or headers.get("x-request-id") != nonce
            or headers.get("x-release-sha") != commit
            or payload.get("release", {}).get("sha") != commit
            or payload.get("release", {}).get("required_schema_revision")
            != REQUIRED_SCHEMA_REVISION
        ):
            raise ValueError("Candidate observation mismatch")
        if path == "ready" and payload.get("dependencies") != {
            "database": "ready",
            "schema_status": "current",
            "content_status": "current",
        }:
            raise ValueError("The API is not serving current database-backed content")
        observations.append(
            {"endpoint": path, "observed_at": clock().isoformat(), "server_date": date.isoformat()}
        )
    return [
        check(
            "candidate.api_identity",
            "Platform",
            True,
            "API health/readiness match the exact candidate and environment; web/OAuth acceptance remains separate.",
            commit=commit,
            environment=environment,
        )
    ], {"observations": observations}
