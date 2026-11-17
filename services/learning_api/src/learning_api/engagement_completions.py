"""Verify persisted completion evidence; never accept a browser-supplied reward identity."""

from __future__ import annotations

from dataclasses import dataclass

from question_bank.course_repository import course_content_hash, lesson_content_hash
from question_bank.english_repository import english_question_content_hash
from question_bank.repository import content_hash

from .engagement_repository import EngagementError


@dataclass(frozen=True)
class Completion:
    subject: str
    action: str
    source_key: str


class IneligibleCompletion(Exception):
    def __init__(self, reason):
        self.reason = reason


def require(value, reason):
    if not value:
        raise IneligibleCompletion(reason)


def _snapshot(value):
    if not value:
        # Missing/mismatched authored content can be repaired; leave the outbox pending.
        raise EngagementError(
            "engagement_content_unavailable", "Completion content is unavailable.", 503
        )


def verify_completion(connection, catalogue, job):
    kind, source_id, learner = job["source_kind"], job["source_id"], job["student_id"]
    if kind == "gat_preview":
        raise IneligibleCompletion("gat_preview_only")
    if kind.startswith("maths_"):
        return _maths(connection, catalogue, learner, source_id, kind)
    return _english(connection, catalogue, learner, source_id, kind)


def _maths(connection, catalogue, learner, source_id, kind):
    session = connection.execute(
        "select * from practice_sessions where id=%s and student_id=%s for share",
        (source_id, learner),
    ).fetchone()
    require(session and session["status"] == "completed", "source_not_completed")
    scope = session["scope"]
    require(scope.get("engagement_preview") is False, "preview_or_legacy_source")
    checkpoint = kind == "maths_checkpoint"
    require(
        scope.get("mode") == ("checkpoint" if checkpoint else "guided_practice"), "ineligible_mode"
    )
    report = (
        catalogue.report_for_unit(scope.get("unit_key"))
        if checkpoint
        else catalogue.report_for_lesson(scope.get("lesson_key"))
    )
    _snapshot(report and report.course.revision == scope.get("course_revision"))
    course = report.course
    require(course.status == "published", "unpublished_content")
    enrolled = connection.execute(
        """select v.* from course_enrolments e join course_versions v on v.id=e.course_version_id
        join courses c on c.id=e.course_id where e.student_id=%s and e.status='active'
        and c.course_key=%s and v.revision=%s for share of e,v""",
        (learner, course.stable_key, course.revision),
    ).fetchone()
    require(enrolled and enrolled["status"] == "published", "inactive_enrolment")
    _snapshot(
        enrolled["content_sha256"] == course_content_hash(course, report.lessons, report.pools)
    )
    if checkpoint:
        unit = next((u for u in course.units if u.stable_key == scope["unit_key"]), None)
        _snapshot(unit)
        expected = unit.checkpoint_question_count
        require(
            connection.execute(
                """select 1 from mastery_events where student_id=%s and source_practice_session_id=%s
            and event_type='checkpoint_passed'""",
                (learner, source_id),
            ).fetchone(),
            "checkpoint_not_passed",
        )
        manifest = next((m for m in report.pools.manifests if m.unit_key == unit.stable_key), None)
        pools = manifest.pools if manifest else []
        pool = next((p for p in pools if p.type == "unit_checkpoint"), None)
        canonical = f"unit:{unit.stable_key}"
    else:
        lesson = next(
            (item for item in report.lessons if item.stable_key == scope["lesson_key"]), None
        )
        _snapshot(lesson and lesson.revision == scope.get("lesson_revision"))
        require(lesson.status == "published", "unpublished_content")
        version = connection.execute(
            """select v.* from lesson_versions v join course_lessons l on l.id=v.lesson_id
            where l.lesson_key=%s and v.revision=%s for share of v""",
            (lesson.stable_key, lesson.revision),
        ).fetchone()
        _snapshot(version and version["content_sha256"] == lesson_content_hash(lesson))
        require(version["status"] == "published", "unpublished_content")
        pool = next(
            (
                p
                for p in report.pools.pools
                if p.type == "lesson_practice" and p.lesson_key == lesson.stable_key
            ),
            None,
        )
        _snapshot(pool)
        expected = pool.expected_question_count
        canonical = f"lesson:{lesson.stable_key}"
    _snapshot(pool)
    require(session["requested_question_count"] == expected, "incomplete_activity")
    allowed = {item.question_key for item in pool.items}
    rows = connection.execute(
        """select a.id,a.status,q.stable_key,q.status as content_status,b.bank_role,
        v.revision,v.content_sha256, exists(select 1 from attempts t where t.session_question_id=a.id
        and t.student_id=%s and t.question_version_id=v.id
        and t.is_correct=(a.status='correct')) as attempted
        from session_questions a join math_question_versions v on v.id=a.question_version_id
        join math_questions q on q.id=v.question_id join math_question_banks b on b.id=q.bank_id
        where a.practice_session_id=%s for share of a,q,v,b""",
        (learner, source_id),
    ).fetchall()
    require(
        len(rows) == expected
        and all(
            r["attempted"]
            and r["status"] in ({"correct", "incorrect"} if checkpoint else {"correct"})
            for r in rows
        ),
        "incomplete_evidence",
    )
    if checkpoint:
        threshold = connection.execute(
            "select checkpoint_passing_percentage from mastery_policies where course_version_id=%s",
            (enrolled["id"],),
        ).fetchone()
        require(
            threshold
            and 100 * sum(r["status"] == "correct" for r in rows) / expected
            >= threshold["checkpoint_passing_percentage"],
            "checkpoint_not_passed",
        )
    questions = {q.stable_key: q for q in report.questions}
    for row in rows:
        require(
            row["bank_role"] == "learning" and row["stable_key"] in allowed,
            "protected_or_wrong_pool",
        )
        question = questions.get(row["stable_key"])
        _snapshot(
            question
            and question.revision == row["revision"]
            and content_hash(question) == row["content_sha256"]
        )
        require(question.status == row["content_status"] == "published", "unpublished_content")
    return Completion(
        "maths", "checkpoint_passed" if checkpoint else "practice_completed", canonical
    )


def _english(connection, catalogue, learner, source_id, kind):
    checkpoint = kind == "english_checkpoint"
    # Both queries are fixed, server-owned strings; no identifiers come from requests.
    query = (
        "select * from english_checkpoint_sessions where id=%s and student_id=%s for share"
        if checkpoint
        else "select * from english_practice_sessions where id=%s and student_id=%s for share"
    )
    session = connection.execute(query, (source_id, learner)).fetchone()
    require(session and session["status"] == "completed", "source_not_completed")
    require(not session["development_drafts"], "preview_source")
    require(
        connection.execute(
            "select 1 from course_enrolments where student_id=%s and status='active' for share",
            (learner,),
        ).fetchone(),
        "inactive_enrolment",
    )
    report = catalogue.english_learner_report
    require(
        report.catalogue.status == report.exam_profile.status == "published", "unpublished_content"
    )
    require(session["exam_profile_key"] == report.exam_profile.profile_key, "wrong_profile")
    if checkpoint:
        form = next((f for f in report.forms if f.form_key == session["form_key"]), None)
        _snapshot(form and form.revision == session["form_revision"])
        require(
            form.form_type == "checkpoint" and form.status == "published", "protected_or_wrong_pool"
        )
        require(
            session["passed"] and form.module_code == session["module_code"],
            "checkpoint_not_passed",
        )
        require(
            set(session["mastery_lesson_keys"]) == set(form.mastery_lesson_keys),
            "wrong_mastery_scope",
        )
        mastered = connection.execute(
            """select lesson_key from english_lesson_progress where student_id=%s
            and lesson_key=any(%s) and state='mastered' for share""",
            (learner, form.mastery_lesson_keys),
        ).fetchall()
        require(
            {r["lesson_key"] for r in mastered} == set(form.mastery_lesson_keys),
            "checkpoint_not_passed",
        )
        keys = form.question_keys
        canonical = f"module:{form.module_code}"
        query = """select a.status,a.correct_parts,a.total_parts,q.stable_key,
        q.status as content_status,v.revision,v.content_sha256,
        exists(select 1 from english_checkpoint_attempts t where t.checkpoint_session_question_id=a.id
        and t.student_id=%s) as attempted from english_checkpoint_session_questions a
        join english_objective_question_versions v on v.id=a.question_version_id
        join english_objective_questions q on q.id=v.question_id
        where a.checkpoint_session_id=%s for share of a,q,v"""
    else:
        require(session["mode"] == "guided_practice", "ineligible_mode")
        lesson = next(
            (item for item in report.lessons if item.stable_key == session["lesson_key"]), None
        )
        _snapshot(lesson and lesson.revision == session["lesson_revision"])
        require(lesson.status == "published", "unpublished_content")
        keys = [key for section in lesson.sections for key in section.question_keys]
        canonical = f"lesson:{lesson.stable_key}"
        query = """select a.status,q.stable_key,q.status as content_status,v.revision,v.content_sha256,
        exists(select 1 from english_objective_attempts t where t.session_question_id=a.id
        and t.student_id=%s) as attempted from english_session_questions a
        join english_objective_question_versions v on v.id=a.question_version_id
        join english_objective_questions q on q.id=v.question_id
        where a.practice_session_id=%s for share of a,q,v"""
    rows = connection.execute(query, (learner, source_id)).fetchall()
    if checkpoint:
        total = sum(row["total_parts"] for row in rows)
        require(
            total > 0 and sum(row["correct_parts"] for row in rows) / total >= 0.75,
            "checkpoint_not_passed",
        )
    require(
        keys
        and session["requested_question_count"] == len(keys) == len(rows)
        and set(keys) == {r["stable_key"] for r in rows},
        "incomplete_activity",
    )
    questions = {q.stable_key: q for q in report.questions}
    for row in rows:
        require(
            row["attempted"] and row["status"] in {"correct", "incorrect"}, "incomplete_evidence"
        )
        question = questions.get(row["stable_key"])
        _snapshot(
            question
            and question.revision == row["revision"]
            and english_question_content_hash(question) == row["content_sha256"]
        )
        require(question.status == row["content_status"] == "published", "unpublished_content")
        require(
            question.exposure_pool == "module_checkpoint"
            if checkpoint
            else question.exposure_pool
            in {"lesson_example", "guided_practice", "independent_practice", "exit_ticket"},
            "protected_or_wrong_pool",
        )
        if question.passage_ref:
            passage = next(
                (
                    p
                    for p in report.passages
                    if p.stable_key == question.passage_ref.stable_key
                    and p.revision == question.passage_ref.revision
                ),
                None,
            )
            require(passage and passage.status == "published", "unpublished_content")
            imported = connection.execute(
                """select v.status,v.content_sha256 from english_passage_versions v
                join english_passages p on p.id=v.passage_id where p.stable_key=%s and v.revision=%s
                for share of v""",
                (passage.stable_key, passage.revision),
            ).fetchone()
            _snapshot(imported and imported["content_sha256"] == passage.content_sha256)
            require(imported["status"] == "published", "unpublished_content")
    return Completion(
        "english", "checkpoint_passed" if checkpoint else "practice_completed", canonical
    )
