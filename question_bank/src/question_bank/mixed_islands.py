"""Compose an explicitly released year-end island from original, revision-pinned bank items."""

from __future__ import annotations

import hashlib
import re
from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator

from .course_models import (
    CourseLessonReference,
    CourseUnit,
    Lesson,
    QuestionPool,
    QuestionPoolCollection,
    QuestionPoolItem,
    QuestionPools,
)
from .models import Model
from .repository import content_hash


class MixedItem(Model):
    key: str
    revision: int = Field(ge=1)
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    # Codes are scoped to their topic. Keep the pairs together.
    outcomes: dict[str, str] = Field(min_length=2, max_length=3)


Role = Literal["practice", "checkpoint", "mock"]

# Fixed, named exceptions to the hashed partition (William, 9 December 2026: use the approved pilot
# questions in the islands, about half of each practice and checkpoint set). The hash puts only 3 of
# the 13 Secondary 2 pilot questions in the practice bucket, so one approved pilot question from the
# mock bucket that no paper had used, before any edition was published, moves to practice. Entries
# are permanent: removing one would let an exposed item change role. Only add an entry for a
# question that has never appeared in a published edition or paper in its hashed role.
ROLE_OVERRIDES: dict[str, Role] = {
    "g4-l3-851": "practice",  # pilot mx2-l3-001, G4 + N5 + N7, difficulty 3
}


def mixed_bucket(key: str) -> Role:
    """The hashed partition of an immutable key, before hard items are held back for mocks."""
    if key in ROLE_OVERRIDES:
        return ROLE_OVERRIDES[key]
    bucket = hashlib.sha256(key.encode()).digest()[0] % 5
    return "mock" if bucket == 0 else "checkpoint" if bucket == 1 else "practice"


def mixed_role(key: str, difficulty: int) -> Role:
    """Partition by immutable identity, so a later edition cannot recycle an exposed item.

    Hard items (the question's ``difficulty`` field is 4 or 5; the key's level digit is only a
    name) never enter island practice: the ones that would have gone there are held for timed
    mocks, which have almost no other eligible hard questions. Checkpoint and mock buckets are
    unchanged. ROLE_OVERRIDES lists the only exceptions.
    """
    role = mixed_bucket(key)
    if key not in ROLE_OVERRIDES and role == "practice" and difficulty >= 4:
        return "mock"
    return role


class MixedEdition(Model):
    stable_key: str
    revision: int = Field(ge=1)
    status: Literal["draft", "reviewed", "published", "retired"] = "draft"
    title: str = "Mixed problems"
    course_revision: int = Field(ge=1)
    practice: list[MixedItem] = Field(min_length=1, max_length=20)
    checkpoint: list[MixedItem] = Field(min_length=1, max_length=40)
    mock: list[MixedItem] = Field(default_factory=list)

    @model_validator(mode="after")
    def roles_are_disjoint(self):
        seen = set()
        for role in ("practice", "checkpoint", "mock"):
            for item in getattr(self, role):
                # Difficulty is checked against the bank in attach_mixed_island; here only the
                # hashed bucket: a mock item comes from the mock or (when hard) practice bucket.
                allowed = {"mock", "practice"} if role == "mock" else {role}
                if item.key in seen or mixed_bucket(item.key) not in allowed:
                    raise ValueError(f"{item.key} cannot be allocated to {role}")
                seen.add(item.key)
        return self


def attach_mixed_island(report, course_root: Path, *, allow_drafts: bool = False) -> None:
    """Only a complete published edition enters the course.

    ``allow_drafts`` is for the staff review site only (draft content is refused in production):
    it lets reviewers walk through a draft edition before it is approved.
    """
    source = course_root / "mixed"
    if not source.is_dir():
        return
    course = report.course
    year = course.school_level[-1]
    lesson = Lesson.model_validate_json((source / f"mixed{year}-lesson-01.json").read_bytes())
    edition = MixedEdition.model_validate_json((source / "edition.json").read_bytes())
    unit_key = f"g3-sec{year}-mixed"
    if edition.stable_key != unit_key:
        raise ValueError("Mixed edition belongs to a different island")
    if (lesson.unit_key, lesson.course_key, lesson.stable_key) != (
        unit_key,
        course.stable_key,
        f"mixed{year}-lesson-01",
    ):
        raise ValueError("Mixed lesson belongs to a different island")
    if set(lesson.outcome_topics) != set(lesson.outcomes):
        raise ValueError("Every mixed lesson outcome needs a topic")
    banks = {q.stable_key: q for bank in report.bank_reports.values() for q in bank.questions}
    syllabus = next(iter(report.bank_reports.values())).catalogue

    def validate_outcome(topic, code):
        subject = syllabus.topic(topic)
        if subject is None or code not in (
            subject.outcome_codes(course.school_level)
            | (subject.outcome_codes("secondary_1") if year == "2" else set())
        ):
            raise ValueError(f"Unknown {course.school_level} mixed outcome {topic} {code}")

    for code, topic in lesson.outcome_topics.items():
        validate_outcome(topic, code)
    selected = edition.practice + edition.checkpoint
    roles = {
        item.key: role
        for role in ("practice", "checkpoint", "mock")
        for item in getattr(edition, role)
    }
    for item in selected + edition.mock:
        q = banks.get(item.key)
        if (
            q is None
            or q.stable_key not in report.review_only_keys
            or q.stable_key in getattr(report, "mock_reserve_keys", set())
            or q.school_level != course.school_level
        ):
            raise ValueError(f"{item.key} is outside this year's mixed bank")
        if q.revision != item.revision or content_hash(q) != item.sha256:
            raise ValueError(f"{item.key} differs from the pinned mixed edition")
        if mixed_role(item.key, q.difficulty) != roles[item.key]:
            raise ValueError(f"{item.key} cannot be allocated to {roles[item.key]}")
        if item.outcomes.get(q.topic_code) != q.primary_outcome:
            raise ValueError(f"{item.key} has the wrong primary outcome")
        for topic, code in item.outcomes.items():
            validate_outcome(topic, code)
    if not allow_drafts and (
        edition.status != "published"
        or lesson.status != "published"
        or any(banks[i.key].status != "published" for i in selected)
    ):
        return
    if edition.course_revision <= course.revision:
        raise ValueError("The mixed edition requires a new immutable course revision")

    pools = []
    for role, items in (
        ("lesson_practice", edition.practice),
        ("unit_checkpoint", edition.checkpoint),
    ):
        practice = role == "lesson_practice"
        pools.append(
            QuestionPool(
                stable_key=f"{unit_key}-{role.replace('_', '-')}",
                type=role,
                lesson_key=lesson.stable_key if practice else None,
                expected_question_count=len(items),
                items=[
                    QuestionPoolItem(
                        position=index,
                        question_key=item.key,
                        source_bank=banks[item.key].bank_key,
                        stage="independent" if practice else "checkpoint",
                    )
                    for index, item in enumerate(items, 1)
                ],
            )
        )
    manifest = QuestionPools(
        course_key=course.stable_key, unit_key=unit_key, bank_key=f"{unit_key}-v1", pools=pools
    )
    unit = CourseUnit(
        stable_key=unit_key,
        position=len(course.units) + 1,
        topic_code="MIXED",
        title="Mixed problems",
        checkpoint_question_count=len(edition.checkpoint),
        lessons=[
            CourseLessonReference(
                stable_key=lesson.stable_key,
                position=1,
                title=lesson.title,
                outcomes=lesson.outcomes,
                required_practice_count=len(edition.practice),
            )
        ],
    )
    counts = dict(course.question_allocation_counts)
    for pool in pools:
        counts[pool.type] += len(pool.items)
    report.pools = QuestionPoolCollection(manifests=[*report.pools.manifests, manifest])
    report.course = course.model_copy(
        update={
            "revision": edition.course_revision,
            "units": [*course.units, unit],
            "question_allocation_counts": counts,
            "mixed_edition": edition.model_dump(exclude={"status"}),
        }
    )
    report.lessons.append(lesson)
    report.review_only_keys.difference_update(item.key for item in selected)
    report.mixed_placements = {item.key: lesson.stable_key for item in selected}
    report.mixed_outcomes = {item.key: item.outcomes for item in selected}
    report.mixed_mock_questions = [
        banks[item.key]
        for item in edition.mock
        if allow_drafts or banks[item.key].status == "published"
    ]
