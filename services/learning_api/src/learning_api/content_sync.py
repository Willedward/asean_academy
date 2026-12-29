"""Compare the serving catalogue with imported immutable PostgreSQL revisions."""
from __future__ import annotations

from question_bank.course_repository import course_content_hash, lesson_content_hash
from question_bank.english_repository import english_question_content_hash
from question_bank.repository import content_hash

from .course_catalogue import CourseCatalogue
from .db import connect


class ContentSyncError(RuntimeError):
    pass


def _row_values(rows):
    """Support both tuple and psycopg dict-row connections used by release tooling."""
    return (tuple(row.values()) if isinstance(row, dict) else row for row in rows)


def build_expected_content(catalogue: CourseCatalogue):
    """Compute expected revisions from the process's validated source snapshot."""
    reports = list(catalogue.reports.values())
    expected = {}
    for report in reports:
        expected.update({
            ("course", report.course.stable_key, report.course.revision):
                (course_content_hash(report.course, report.lessons, report.pools), report.course.status),
            **{("lesson", item.stable_key, item.revision): (lesson_content_hash(item), item.status)
               for item in report.lessons},
            **{("question", item.stable_key, item.revision): (content_hash(item), item.status)
               for item in report.questions},
        })
    english = catalogue.english_learner_report
    expected_english_questions = {
        (item.stable_key, item.revision): (english_question_content_hash(item), item.status)
        for item in english.questions
    }
    expected_passages = {
        (item.stable_key, item.revision): (item.content_sha256, item.status)
        for item in english.passages
    }
    summary = {
        "status": "current",
        # The first course, kept for single-course readers; see courses for all of them.
        "course_key": reports[0].course.stable_key,
        "course_revision": reports[0].course.revision,
        "courses": [
            {"course_key": report.course.stable_key, "course_revision": report.course.revision}
            for report in reports
        ],
        "lessons": sum(len(report.lessons) for report in reports),
        "questions": sum(len(report.questions) for report in reports),
        "english_passages": len(english.passages),
        "english_questions": len(english.questions),
    }
    return expected, expected_english_questions, expected_passages, summary


MATH_VERSIONS = """
    select 'course' as kind, c.course_key as key, v.revision, v.content_sha256 as digest,
           v.status::text as status
    from course_versions v join courses c on c.id = v.course_id
    union all
    select 'lesson', l.lesson_key, v.revision, v.content_sha256, v.status::text
    from lesson_versions v join course_lessons l on l.id = v.lesson_id
    union all
    select 'question', q.stable_key, v.revision, v.content_sha256, q.status::text
    from math_question_versions v join math_questions q on q.id = v.question_id
"""
ENGLISH_QUESTION_VERSIONS = """
    select 'english_question' as kind, questions.stable_key as key, versions.revision,
           versions.content_sha256 as digest, questions.status::text as status
    from english_objective_question_versions versions
    join english_objective_questions questions on questions.id = versions.question_id
"""
PASSAGE_VERSIONS = """
    select 'english_passage' as kind, passages.stable_key as key, versions.revision,
           versions.content_sha256 as digest, versions.status::text as status
    from english_passage_versions versions
    join english_passages passages on passages.id = versions.passage_id
"""


def _everything_matches(connection, expected) -> bool:
    """Count matches inside the database so a readiness probe receives one number, not every row.

    The probe runs every few seconds; returning all revision digests cost gigabytes of egress.
    """
    rows = [(kind, key, revision, digest, status)
            for (kind, key, revision), (digest, status) in expected.items()]
    if not rows:
        return True
    columns = [list(column) for column in zip(*rows, strict=True)]
    row = connection.execute(
        f"""
        with expected(kind, key, revision, digest, status) as (
            select * from unnest(%s::text[], %s::text[], %s::integer[], %s::text[], %s::text[])
        ), actual as ({MATH_VERSIONS} union all {ENGLISH_QUESTION_VERSIONS}
                      union all {PASSAGE_VERSIONS})
        select count(distinct (expected.kind, expected.key, expected.revision))
        from expected join actual using (kind, key, revision, digest, status)
        """,
        columns,
    ).fetchone()
    count = next(iter(row.values())) if isinstance(row, dict) else row[0]
    return count == len(rows)


def check_content(connection, catalogue: CourseCatalogue) -> dict:
    expected, expected_english_questions, expected_passages, summary = catalogue.expected_content
    combined = {
        **expected,
        **{("english_question", *key): value for key, value in expected_english_questions.items()},
        **{("english_passage", *key): value for key, value in expected_passages.items()},
    }
    if _everything_matches(connection, combined):
        return {**summary, "courses": [course.copy() for course in summary["courses"]]}
    # Something differs: fetch the rows to name what is out of sync.
    # Do not compare is_current: old and new releases can overlap during a rolling deploy.
    rows = connection.execute("""
        select 'course', c.course_key, v.revision, v.content_sha256, v.status::text
        from course_versions v join courses c on c.id = v.course_id
        union all
        select 'lesson', l.lesson_key, v.revision, v.content_sha256, v.status::text
        from lesson_versions v join course_lessons l on l.id = v.lesson_id
        union all
        select 'question', q.stable_key, v.revision, v.content_sha256, q.status::text
        from math_question_versions v join math_questions q on q.id = v.question_id
    """).fetchall()
    actual = {(kind, key, revision): (digest, status)
              for kind, key, revision, digest, status in _row_values(rows)}
    mismatches = [f"{kind}:{key}:r{revision}"
                  for (kind, key, revision), value in expected.items()
                  if actual.get((kind, key, revision)) != value]
    if mismatches:
        raise ContentSyncError(
            "Imported content is out of sync: " + ", ".join(mismatches[:8])
            + ". Run corepack pnpm bootstrap:api --apply."
        )
    english_question_rows = connection.execute("""
        select questions.stable_key, versions.revision, versions.content_sha256,
               questions.status::text
        from english_objective_question_versions versions
        join english_objective_questions questions on questions.id=versions.question_id
    """).fetchall()
    actual_english_questions = {
        (key, revision): (digest, status)
        for key, revision, digest, status in _row_values(english_question_rows)
    }
    english_question_mismatches = [
        f"english_question:{key}:r{revision}"
        for (key, revision), value in expected_english_questions.items()
        if actual_english_questions.get((key, revision)) != value
    ]
    passage_rows = connection.execute("""
        select passages.stable_key, versions.revision, versions.content_sha256,
               versions.status::text
        from english_passage_versions versions
        join english_passages passages on passages.id=versions.passage_id
    """).fetchall()
    actual_passages = {
        (key, revision): (digest, status)
        for key, revision, digest, status in _row_values(passage_rows)
    }
    passage_mismatches = [
        f"english_passage:{key}:r{revision}"
        for (key, revision), value in expected_passages.items()
        if actual_passages.get((key, revision)) != value
    ]
    english_mismatches = english_question_mismatches + passage_mismatches
    if english_mismatches:
        raise ContentSyncError(
            "Imported English content is out of sync: "
            + ", ".join(english_mismatches[:8])
            + ". Run corepack pnpm bootstrap:api --apply."
        )
    return {**summary, "courses": [course.copy() for course in summary["courses"]]}


def verify_database_content(database_url: str, catalogue: CourseCatalogue) -> dict:
    with connect(database_url, connect_timeout=5, prepare_threshold=None) as connection:
        return check_content(connection, catalogue)
