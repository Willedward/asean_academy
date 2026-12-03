"""Application service for lesson history and practice days."""

from __future__ import annotations

from datetime import date, timedelta

from .course_catalogue import CourseCatalogue
from .progress_history_repository import ProgressHistoryRepository
from .progress_repository import ProgressError, ProgressRepository

MAX_PRACTICE_DAY_SPAN = 366
DEFAULT_PRACTICE_DAY_SPAN = 35

_PROGRESS_WORDS = {
    "not_started": "Not started",
    "in_progress": "Started",
    "practice_completed": "Started",
    "proficient": "Learned",
    "mastered": "Mastered",
}


def progress_word(state: str) -> str:
    """The one word a learner sees for a lesson state (decision P3's proposed mapping)."""

    return _PROGRESS_WORDS[state]


class ProgressHistoryService:
    def __init__(
        self,
        catalogue: CourseCatalogue,
        progress: ProgressRepository,
        history: ProgressHistoryRepository,
        learner_id: str,
    ):
        self.catalogue = catalogue
        self.progress = progress
        self.history = history
        self.learner_id = learner_id

    def _owned_lesson(self, lesson_key: str):
        report = self.catalogue.report_for_lesson(lesson_key)
        # A learner with no enrolment is the local development learner; production
        # routes reach this service only through the enrolled-learner check.
        active = set(self.progress.active_course_keys(self.learner_id))
        if report is None or (active and report.course.stable_key not in active):
            raise ProgressError("lesson_not_found", "The requested lesson was not found.", 404)
        return next(
            candidate for candidate in report.lessons if candidate.stable_key == lesson_key
        )

    def lesson_history(self, lesson_key: str) -> dict:
        lesson = self._owned_lesson(lesson_key)
        record = next(
            (
                item
                for item in self.progress.lesson_progress(self.learner_id)
                if item.lesson_key == lesson_key
            ),
            None,
        )
        state = record.state if record else "not_started"
        sessions = []
        for item in self.history.lesson_history(self.learner_id, lesson_key):
            count = item.question_count
            sessions.append(
                {
                    "session_id": item.session_id,
                    "mode": item.mode,
                    "completed_at": item.completed_at,
                    "question_count": count,
                    "correct_first_try": item.correct_first_try,
                    "correct_count": item.correct_count,
                    "gave_up_count": item.gave_up_count,
                    # The same rule as the lesson's own eventual percentage.
                    "eventual_correct_percentage": round(
                        (100 * item.correct_count / count) if count else 0, 2
                    ),
                    "hints_used": item.hints_used,
                }
            )
        return {
            "learner_id": self.learner_id,
            "course_key": lesson.course_key,
            "lesson_key": lesson.stable_key,
            "lesson_title": lesson.title,
            "state": state,
            "progress_word": progress_word(state),
            "sessions": sessions,
        }

    def practice_days(self, first: date | None, last: date | None) -> dict:
        clock = self.history.learner_clock(self.learner_id)
        last = last or clock.today
        first = first or last - timedelta(days=DEFAULT_PRACTICE_DAY_SPAN - 1)
        if first > last:
            raise ProgressError(
                "practice_days_range_invalid", "from must not be after to.", 422
            )
        if (last - first).days + 1 > MAX_PRACTICE_DAY_SPAN:
            raise ProgressError(
                "practice_days_range_too_long",
                f"Request at most {MAX_PRACTICE_DAY_SPAN} days at a time.",
                422,
            )
        days = self.history.practice_days(self.learner_id, first, last, clock)
        return {
            "learner_id": self.learner_id,
            "timezone": clock.timezone,
            "today": clock.today,
            "from_date": first,
            "to_date": last,
            "source": "engagement_streak" if clock.engagement_account else "learning_activity",
            "days": days,
        }
