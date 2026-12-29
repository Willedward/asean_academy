"""Read validated Git-authored course snapshots for development and import previews."""

from __future__ import annotations

from functools import cached_property
from pathlib import Path
from threading import RLock

from question_bank.authoring import load_manifest
from question_bank.course_models import ActiveRecallSection
from question_bank.course_registry import validate_course_registry
from question_bank.course_validation import validate_course
from question_bank.english_authoring import question_batch_map, validate_english_authoring
from question_bank.english_validation import validate_english_foundation
from question_bank.english_word_list import validate_word_lists
from question_bank.gat_bank import GAT_BANK_PATH, GatBankError, load_gat_bank
from question_bank.practice import is_exact_form
from question_bank.validation import validate_catalogue

from .course_contracts import (
    CourseLessonMap,
    CourseMapResponse,
    CourseRegistryCourseResponse,
    CourseRegistryLessonResponse,
    CourseRegistryResponse,
    CourseRegistryUnitResponse,
    CourseUnitMap,
    LessonResponse,
    PracticeEntry,
)

COURSE_ROOT = Path("backend_resources/courses/g3_math/secondary_1/n1/v1")
COURSE_CATALOGUE_ROOT = Path("backend_resources/courses/g3_math")
BANK_ROOT = Path("backend_resources/question_bank/g3_math")
COURSE_REGISTRY_PATH = Path("backend_resources/courses/g3_math/v1/registry.json")
SYLLABUS_PATH = Path("backend_resources/syllabi/g3_math/v1/catalogue.json")
ENGLISH_ROOT = Path("backend_resources/english/v1")


class _SnapshotProperty(cached_property):
    """Coalesce concurrent validation of a serving snapshot, scoped to one catalogue.

    cached_property alone permits duplicate first evaluations on supported Python versions.
    Its second cache check runs under the instance lock; exceptions remain uncached.
    """

    def __get__(self, instance, owner=None):
        if instance is None:
            return self
        with instance._snapshot_lock:
            return super().__get__(instance, owner)


class CatalogueError(RuntimeError):
    def __init__(self, code: str, message: str, status_code: int):
        super().__init__(message)
        self.code = code
        self.status_code = status_code


def public_lesson_section(section) -> dict:
    """Remove checker answers and locked feedback from lesson concept checks."""
    if not isinstance(section, ActiveRecallSection):
        return section.model_dump(mode="json")
    return {
        "stable_key": section.stable_key,
        "position": section.position,
        "type": section.type,
        "title": section.title,
        "prompt": [block.model_dump(mode="json") for block in section.prompt],
        "response_type": section.response.type,
        "exact_form": is_exact_form(section.response),
    }


class CourseCatalogue:
    def __init__(self, repository_root: Path, *, allow_drafts: bool, mixed_islands_enabled: bool = False):
        self.repository_root = repository_root.resolve()
        self.allow_drafts = allow_drafts
        self.mixed_islands_enabled = mixed_islands_enabled
        self._snapshot_lock = RLock()

    @_SnapshotProperty
    def reports(self):
        reports = {}
        course_root = self.repository_root / COURSE_CATALOGUE_ROOT
        for course_path in sorted(course_root.glob("**/v1/course.json")):
            report = validate_course(course_path.parent, self.repository_root / BANK_ROOT)
            if not report.valid or report.course is None or report.pools is None:
                raise CatalogueError(
                    "course_content_invalid",
                    f"The course source at {course_path.parent} failed validation and is "
                    "temporarily unavailable.",
                    503,
                )
            if self.mixed_islands_enabled:
                from question_bank.mixed_islands import attach_mixed_island
                try:
                    attach_mixed_island(report, course_path.parent, allow_drafts=self.allow_drafts)
                except ValueError as exc:
                    raise CatalogueError("mixed_content_invalid", "The mixed island content is unavailable.", 503) from exc
            reports[report.course.stable_key] = report
        if not reports:
            raise CatalogueError(
                "course_content_invalid",
                "No authored course sources were found.",
                503,
            )
        return reports

    @_SnapshotProperty
    def expected_content(self):
        from .content_sync import build_expected_content

        return build_expected_content(self)

    @_SnapshotProperty
    def gat_bank_source(self):
        """The authored GAT bank, or None while there is none. Never sent to learners."""
        try:
            return load_gat_bank(self.repository_root / GAT_BANK_PATH)
        except GatBankError as exc:
            raise CatalogueError(
                "gat_bank_invalid",
                "The GAT bank source failed validation and cannot be reviewed.",
                503,
            ) from exc

    @_SnapshotProperty
    def review_items(self):
        from .content_review import build_catalogue_review_items

        return tuple(build_catalogue_review_items(self))

    @cached_property
    def report(self):
        """Deprecated Secondary 1 alias kept for the single-course release gate.

        Learner services must use report_for_lesson, report_for_unit or reports.
        """
        try:
            return self.reports["g3-sec1-math"]
        except KeyError as exc:
            raise CatalogueError(
                "course_content_invalid",
                f"The learner course source at {COURSE_ROOT} is unavailable.",
                503,
            ) from exc

    @cached_property
    def _reports_by_lesson(self):
        return {
            lesson.stable_key: report
            for report in self.reports.values()
            for lesson in report.lessons
        }

    @cached_property
    def _reports_by_unit(self):
        return {
            unit.stable_key: report
            for report in self.reports.values()
            for unit in report.course.units
        }

    def report_for_lesson(self, lesson_key: str):
        """Return the course report owning a lesson, or None when the key is unknown."""
        return self._reports_by_lesson.get(lesson_key)

    def report_for_unit(self, unit_key: str):
        """Return the course report owning a unit, or None when the key is unknown."""
        return self._reports_by_unit.get(unit_key)

    @cached_property
    def registry_report(self):
        report = validate_course_registry(
            self.repository_root / COURSE_REGISTRY_PATH,
            self.repository_root / SYLLABUS_PATH,
        )
        if not report.valid or report.registry is None:
            raise CatalogueError(
                "course_registry_invalid",
                "The course registry failed validation and is temporarily unavailable.",
                503,
            )
        return report

    @cached_property
    def questions(self):
        """Deprecated Secondary 1 alias kept for the single-course release gate."""
        return self.report.questions

    @cached_property
    def all_questions(self):
        """Return the learner questions of every course. Stable keys are globally unique."""
        return [question for report in self.reports.values() for question in report.questions]

    @_SnapshotProperty
    def review_catalogue_report(self):
        report = validate_catalogue(
            self.repository_root / BANK_ROOT,
            self.repository_root / SYLLABUS_PATH,
        )
        if not report.valid:
            raise CatalogueError(
                "review_content_invalid",
                "The authored question catalogue failed validation and cannot be reviewed.",
                503,
            )
        return report

    @cached_property
    def review_questions(self):
        """Return every valid authored question, including banks not deployed to learners."""
        return self.review_catalogue_report.questions

    @_SnapshotProperty
    def review_question_batches(self) -> dict[str, str]:
        """Map authored question keys to their controlled authoring batch."""
        authored_keys = {question.stable_key for question in self.review_questions}
        batches: dict[str, str] = {}
        for path in sorted((self.repository_root / BANK_ROOT).glob("**/batches/*.json")):
            manifest = load_manifest(path)
            for question_key in manifest.question_keys:
                if question_key in authored_keys:
                    batches[question_key] = manifest.batch_id
        return batches

    @_SnapshotProperty
    def english_review_report(self):
        """Return valid English drafts for the protected administrator review queue."""
        report = validate_english_foundation(self.repository_root / ENGLISH_ROOT)
        if not report.valid:
            raise CatalogueError(
                "english_review_content_invalid",
                "The authored English foundation failed validation and cannot be reviewed.",
                503,
            )
        return report

    @_SnapshotProperty
    def english_learner_report(self):
        """Return validated English sources for learner-safe service adapters."""
        report = validate_english_foundation(self.repository_root / ENGLISH_ROOT)
        if not report.valid or report.catalogue is None:
            raise CatalogueError(
                "english_course_invalid",
                "The authored English course failed validation and is unavailable.",
                503,
            )
        return report

    @_SnapshotProperty
    def english_word_lists(self):
        """Validated daily word lists (Words), by list key."""
        results = validate_word_lists(self.repository_root / ENGLISH_ROOT)
        if not results or any(not report.valid for _, report in results):
            raise CatalogueError(
                "english_word_list_invalid",
                "The daily word list failed validation and is unavailable.",
                503,
            )
        return {report.word_list.list_key: report.word_list for _, report in results}

    @_SnapshotProperty
    def english_review_question_batches(self) -> dict[str, str]:
        root = self.repository_root / ENGLISH_ROOT
        report = validate_english_authoring(root, content_checks=False)
        if not report.valid:
            raise CatalogueError(
                "english_authoring_invalid",
                "English batches are invalid and cannot be reviewed.",
                503,
            )
        return question_batch_map(root)

    def course_registry(self) -> CourseRegistryResponse:
        registry = self.registry_report.registry

        def available(status: str) -> bool:
            return status == "published" or (self.allow_drafts and status in {"draft", "reviewed"})

        courses = []
        for course in registry.courses:
            course_available = available(course.content_status)
            units = []
            for unit in course.units:
                unit_available = course_available and available(unit.content_status)
                lessons = []
                for lesson in unit.lessons:
                    lesson_available = unit_available and available(lesson.content_status)
                    lessons.append(
                        CourseRegistryLessonResponse(
                            stable_key=lesson.stable_key,
                            position=lesson.position,
                            title=lesson.title,
                            outcomes=lesson.outcomes,
                            content_status=lesson.content_status,
                            available=lesson_available,
                            href=(f"/lessons/{lesson.stable_key}" if lesson_available else None),
                        )
                    )
                units.append(
                    CourseRegistryUnitResponse(
                        stable_key=unit.stable_key,
                        position=unit.position,
                        syllabus_position=unit.syllabus_position,
                        topic_code=unit.topic_code,
                        title=unit.title,
                        strand=unit.strand,
                        content_status=unit.content_status,
                        available=unit_available,
                        lessons=lessons,
                    )
                )
            report = self.reports.get(course.stable_key)
            for mixed_unit in (report.course.units if report else []):
                if mixed_unit.topic_code != "MIXED":
                    continue
                lesson = next(item for item in report.lessons if item.unit_key == mixed_unit.stable_key)
                units.append(CourseRegistryUnitResponse(
                    stable_key=mixed_unit.stable_key, position=mixed_unit.position,
                    syllabus_position=mixed_unit.position, topic_code="MIXED", title=mixed_unit.title,
                    strand="Mixed problems", content_status=lesson.status, available=True,
                    lessons=[CourseRegistryLessonResponse(
                        stable_key=lesson.stable_key, position=1, title=lesson.title, outcomes=lesson.outcomes,
                        content_status=lesson.status, available=True, href=f"/lessons/{lesson.stable_key}",
                    )],
                ))
            courses.append(
                CourseRegistryCourseResponse(
                    stable_key=course.stable_key,
                    position=course.position,
                    school_level=course.school_level,
                    title=course.title,
                    description=course.description,
                    content_status=course.content_status,
                    available=course_available,
                    href=(f"/courses/{course.stable_key}" if course_available else None),
                    units=units,
                )
            )
        return CourseRegistryResponse(
            version_key=registry.version_key,
            programme_key=registry.programme_key,
            curriculum_version=registry.curriculum_version,
            subject=registry.subject,
            content_status=registry.status,
            course_count=len(registry.courses),
            topic_group_count=sum(len(item.units) for item in courses),
            lesson_count=sum(len(unit.lessons) for item in courses for unit in item.units),
            outcome_count=registry.outcome_count,
            courses=courses,
        )

    def _assert_visible(self, status: str):
        if status != "published" and not self.allow_drafts:
            raise CatalogueError(
                "course_not_found",
                "The requested course is not available.",
                404,
            )

    def asset_model(self, content_kind: str, stable_key: str):
        """Return the validated source used by asset authorization and resolution."""
        candidates = (
            self.review_questions
            if content_kind == "question"
            else [lesson for report in self.reports.values() for lesson in report.lessons]
            if content_kind == "lesson"
            else []
        )
        model = next((item for item in candidates if item.stable_key == stable_key), None)
        if model is None:
            raise CatalogueError("content_asset_not_found", "The diagram was not found.", 404)
        return model

    def content_asset(self, content_kind: str, stable_key: str, asset_key: str):
        """Resolve a validated authored image without exposing repository paths."""
        model = self.asset_model(content_kind, stable_key)
        if content_kind == "question":
            version = model.bank_key.rsplit("-v", 1)[-1]
            source_root = (
                self.repository_root
                / BANK_ROOT
                / model.school_level
                / model.topic_code.lower()
                / f"v{version}"
            )
        elif content_kind == "lesson":
            candidates = list(
                (self.repository_root / COURSE_CATALOGUE_ROOT).glob(f"**/lessons/{stable_key}.json")
            )
            source_path = next(
                (
                    path
                    for path in candidates
                    if f'"course_key": "{model.course_key}"' in path.read_text(encoding="utf-8")
                ),
                None,
            )
            if source_path is None:
                raise CatalogueError("content_asset_not_found", "The diagram was not found.", 404)
            source_root = source_path.parent.parent
        else:
            raise CatalogueError("content_asset_not_found", "The diagram was not found.", 404)

        asset = next((item for item in model.assets if item.asset_key == asset_key), None)
        if asset is None:
            raise CatalogueError("content_asset_not_found", "The diagram was not found.", 404)
        source_root = source_root.resolve()
        asset_path = (source_root / asset.path).resolve()
        if not asset_path.is_relative_to(source_root) or not asset_path.is_file():
            raise CatalogueError("content_asset_not_found", "The diagram was not found.", 404)
        return asset_path, asset

    def course_map(self, course_key: str) -> CourseMapResponse:
        report = self.reports.get(course_key)
        if report is None:
            raise CatalogueError("course_not_found", "The requested course was not found.", 404)
        course = report.course
        self._assert_visible(course.status)

        lesson_by_key = {lesson.stable_key: lesson for lesson in report.lessons}
        units = []
        for unit in course.units:
            lesson_maps = []
            for reference in unit.lessons:
                lesson = lesson_by_key[reference.stable_key]
                material_ready = bool(lesson.sections) and lesson.status == "published"
                unlocked = not lesson.prerequisite_lessons and unit.topic_code != "MIXED"
                lesson_maps.append(
                    CourseLessonMap(
                        stable_key=lesson.stable_key,
                        position=lesson.position,
                        title=lesson.title,
                        summary=lesson.summary,
                        outcomes=lesson.outcomes,
                        estimated_minutes=lesson.estimated_minutes,
                        objectives=lesson.objectives,
                        required_practice_count=reference.required_practice_count,
                        content_status=lesson.status,
                        learning_material_state="ready" if material_ready else "pending",
                        availability="available" if material_ready else "content_pending",
                        unlocked=unlocked,
                        unlock_reason=(None if unlocked else "prerequisite_not_proficient"),
                        href=f"/lessons/{lesson.stable_key}",
                    )
                )
            units.append(
                CourseUnitMap(
                    stable_key=unit.stable_key,
                    position=unit.position,
                    title=unit.title,
                    checkpoint_question_count=unit.checkpoint_question_count,
                    checkpoint_available=False,
                    lessons=lesson_maps,
                )
            )
        return CourseMapResponse(
            stable_key=course.stable_key,
            revision=course.revision,
            title=course.title,
            description=course.description,
            subject=course.subject,
            school_level=course.school_level,
            content_status=course.status,
            development_preview=course.status != "published",
            units=units,
        )

    @cached_property
    def first_lesson_keys(self) -> frozenset[str]:
        """The first lesson (lowest position) of every unit, in every course: the free plan's lessons."""
        keys: set[str] = set()
        for report in self.reports.values():
            positions = {lesson.stable_key: lesson.position for lesson in report.lessons}
            for unit in report.course.units:
                in_unit = [ref.stable_key for ref in unit.lessons if ref.stable_key in positions]
                if in_unit:
                    keys.add(min(in_unit, key=lambda key: positions[key]))
        return frozenset(keys)

    def lesson_is_free(self, lesson_key: str) -> bool:
        """True for the first lesson of a unit, and for keys the catalogue does not know (it 404s them itself)."""
        known = any(
            lesson.stable_key == lesson_key for report in self.reports.values() for lesson in report.lessons
        )
        return not known or lesson_key in self.first_lesson_keys

    def lesson(self, lesson_key: str) -> LessonResponse:
        report = next(
            (
                candidate
                for candidate in self.reports.values()
                if any(lesson.stable_key == lesson_key for lesson in candidate.lessons)
            ),
            None,
        )
        if report is None:
            raise CatalogueError("lesson_not_found", "The requested lesson was not found.", 404)
        course = report.course
        self._assert_visible(course.status)
        lesson = next(
            candidate for candidate in report.lessons if candidate.stable_key == lesson_key
        )
        if lesson is None:
            raise CatalogueError("lesson_not_found", "The requested lesson was not found.", 404)
        self._assert_visible(lesson.status)
        pool = next(
            (
                candidate
                for candidate in report.pools.pools
                if candidate.type == "lesson_practice" and candidate.lesson_key == lesson.stable_key
            ),
            None,
        )
        if pool is None:
            raise CatalogueError(
                "lesson_pool_missing",
                "Practice has not been configured for this lesson.",
                503,
            )
        material_ready = bool(lesson.sections) and lesson.status == "published"
        return LessonResponse(
            stable_key=lesson.stable_key,
            revision=lesson.revision,
            course_key=lesson.course_key,
            unit_key=lesson.unit_key,
            position=lesson.position,
            title=lesson.title,
            summary=lesson.summary,
            outcomes=lesson.outcomes,
            estimated_minutes=lesson.estimated_minutes,
            objectives=lesson.objectives,
            content_status=lesson.status,
            development_preview=lesson.status != "published",
            learning_material_state="ready" if material_ready else "pending",
            sections=[public_lesson_section(section) for section in lesson.sections],
            assets=[asset.model_dump(mode="json") for asset in lesson.assets],
            practice=PracticeEntry(
                lesson_key=lesson.stable_key,
                question_count=pool.expected_question_count,
                available=material_ready,
                development_available=self.allow_drafts and not material_ready,
                unavailable_reason=None if material_ready else "content_not_reviewed",
            ),
        )
