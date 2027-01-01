from pathlib import Path

import pytest
from question_bank.course_repository import course_content_hash, lesson_content_hash
from question_bank.english_repository import english_question_content_hash
from question_bank.repository import content_hash

from learning_api.content_sync import ContentSyncError, check_content
from learning_api.course_catalogue import CourseCatalogue

ROOT = Path(__file__).resolve().parents[3]


class Rows:
    def __init__(self, rows, english_questions, english_passages):
        self.rows = rows
        self.english_questions = english_questions
        self.english_passages = english_passages
        self.current = rows

    def execute(self, query, params=None):
        if "unnest" in query:
            # The one-number match count that readiness asks the database for.
            def values(row):
                return tuple(row.values()) if isinstance(row, dict) else tuple(row)

            stored = {values(row) for row in self.rows}
            stored |= {("english_question", *values(row)) for row in self.english_questions}
            stored |= {("english_passage", *values(row)) for row in self.english_passages}
            self.current = [(sum(row in stored for row in zip(*params, strict=True)),)]
            return self
        if "english_objective_question_versions" in query:
            self.current = self.english_questions
        elif "english_passage_versions" in query:
            self.current = self.english_passages
        else:
            self.current = self.rows
        return self

    def fetchall(self):
        return self.current

    def fetchone(self):
        return self.current[0]


def imported(catalogue):
    rows = []
    for report in catalogue.reports.values():
        rows.append(
            (
                "course",
                report.course.stable_key,
                report.course.revision,
                course_content_hash(report.course, report.lessons, report.pools),
                report.course.status,
            )
        )
        rows.extend(
            (
                "lesson",
                lesson.stable_key,
                lesson.revision,
                lesson_content_hash(lesson),
                lesson.status,
            )
            for lesson in report.lessons
        )
        rows.extend(
            ("question", q.stable_key, q.revision, content_hash(q), q.status)
            for q in report.questions
        )
    return rows


def database(catalogue, rows=None):
    english = catalogue.english_learner_report
    return Rows(
        rows if rows is not None else imported(catalogue),
        [
            (
                question.stable_key,
                question.revision,
                english_question_content_hash(question),
                question.status,
            )
            for question in english.questions
        ],
        [
            (passage.stable_key, passage.revision, passage.content_sha256, passage.status)
            for passage in english.passages
        ],
    )


def test_exact_content_revisions_are_required_even_when_database_exists(monkeypatch):
    from learning_api import content_sync

    catalogue = CourseCatalogue(ROOT, allow_drafts=True)
    rows = imported(catalogue)
    result = check_content(database(catalogue, rows), catalogue)
    assert result["questions"] == 2058 + 40 + 32  # + Sec 1 (40) and Sec 2 (32) hard-extension challenges
    assert result["lessons"] == 87
    assert [course["course_key"] for course in result["courses"]] == [
        "g3-sec1-math",
        "g3-sec2-math",
    ]
    def unexpected_rehash(*args):
        pytest.fail("Readiness recalculated an unchanged source hash.")

    for name in ("course_content_hash", "lesson_content_hash", "content_hash", "english_question_content_hash"):
        monkeypatch.setattr(content_sync, name, unexpected_rehash)

    assert check_content(database(catalogue, rows), catalogue) == result
    # A missing Secondary 2 course must block readiness like a missing Secondary 1 one.
    without_sec2 = [row for row in rows if row[1] != "g3-sec2-math"]
    with pytest.raises(ContentSyncError, match="course:g3-sec2-math"):
        check_content(database(catalogue, without_sec2), catalogue)
    # A healthy database with an older lesson must not report ready.
    missing_lesson = [row for row in rows if row[1] != "n1-lesson-01"]
    with pytest.raises(ContentSyncError, match=r"lesson:n1-lesson-01:r\d+"):
        check_content(database(catalogue, missing_lesson), catalogue)


def test_same_revision_with_changed_hash_or_publication_status_is_rejected():
    catalogue = CourseCatalogue(ROOT, allow_drafts=True)
    rows = imported(catalogue)
    rows[0] = (*rows[0][:3], "0" * 64, rows[0][4])
    with pytest.raises(ContentSyncError):
        check_content(database(catalogue, rows), catalogue)
    rows = imported(catalogue)
    other_status = "draft" if rows[0][4] == "published" else "published"
    rows[0] = (*rows[0][:4], other_status)
    with pytest.raises(ContentSyncError):
        check_content(database(catalogue, rows), catalogue)


def test_missing_english_revision_blocks_readiness():
    catalogue = CourseCatalogue(ROOT, allow_drafts=True)
    stored = database(catalogue)
    stored.english_questions = [row for row in stored.english_questions if row[0] != "ev-l1-001"]

    with pytest.raises(ContentSyncError, match="english_question:ev-l1-001:r3"):
        check_content(stored, catalogue)


def test_release_gate_dict_row_connections_use_values_not_column_names():
    catalogue = CourseCatalogue(ROOT, allow_drafts=True)
    stored = database(catalogue)
    for attribute in ("rows", "english_questions", "english_passages"):
        setattr(stored, attribute, [dict(enumerate(row)) for row in getattr(stored, attribute)])
    stored.current = stored.rows
    assert check_content(stored, catalogue)["english_questions"] == 496
