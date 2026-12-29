"""Try a free lesson: one short maths lesson for a visitor with no account, kept for the new account.

What a visitor can reach is fixed here, per entry level: two sections of the first lesson of that
level's course, and three questions from that lesson's own practice pool. Nothing else of the bank
is served. The server marks every answer; an answer, hint or worked solution is only sent after
the visitor has answered. The visitor's typed answers are not stored, only right or wrong.

A visitor gets a random token (kept by the browser, stored here as a hash) that is good for a day.
When they finish they get a short claim code. Once the student has an account, signing in and
sending the code adds the lesson's sections to their progress. Content files are never changed.
"""

from __future__ import annotations

import copy
import hashlib
import hmac
import ipaddress
import logging
import secrets
import threading
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any, Literal, Protocol
from uuid import uuid4

from fastapi import APIRouter, Header, HTTPException, Request, Response
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import Field
from question_bank.checking import check_answer
from question_bank.practice import (
    MAX_UNCOUNTED_FORMAT_ERRORS,
    public_question,
    solution_for,
    unlocked_hints_for,
)

from .abuse import POLICIES, RateLimitPolicy, client_ip, opaque_subject
from .contracts import ApiModel
from .conventions import current_request_id
from .course_catalogue import CatalogueError, public_lesson_section
from .db import connect
from .dependencies import EnrolledLearnerDependency, ProgressServiceDependency, rate_limiter
from .progress_repository import ProgressError

LOGGER = logging.getLogger("learning_api.try_lesson")

TOKEN_HEADER = "X-Try-Lesson-Token"
TOKEN_LIFETIME = timedelta(hours=24)
CLAIM_LIFETIME = timedelta(days=7)
# Two marked tries per question, as in lesson practice, then the worked solution.
MAX_ATTEMPTS = 2
CLAIM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # No 0/O or 1/I: codes are read aloud and typed.
CLAIM_LENGTH = 8

# IP limits are keyed on the address for IPv4 and its /64 for IPv6, so rotating IPv6 addresses
# does not get past them (security review L4). Starts also have one daily cap for everyone.
POLICIES["try_lesson_start_ip"] = RateLimitPolicy("try_lesson_start_ip", 12, 60 * 60, "ip")
POLICIES["try_lesson_start_global"] = RateLimitPolicy("try_lesson_start_global", 2000, 24 * 60 * 60, "global")
POLICIES["try_lesson_read_ip"] = RateLimitPolicy("try_lesson_read_ip", 240, 10 * 60, "ip")
POLICIES["try_lesson_answer_ip"] = RateLimitPolicy("try_lesson_answer_ip", 120, 10 * 60, "ip")
POLICIES["try_lesson_answer_token"] = RateLimitPolicy("try_lesson_answer_token", 40, 24 * 60 * 60, "try-token")
POLICIES["try_lesson_claim_ip"] = RateLimitPolicy("try_lesson_claim_ip", 30, 15 * 60, "ip")
POLICIES["try_lesson_claim_learner"] = RateLimitPolicy("try_lesson_claim_learner", 10, 15 * 60, "learner")

Level = Literal["sec1", "sec3"]
Lang = Literal["en", "id"]


@dataclass(frozen=True, slots=True)
class TryPlan:
    """Which parts of an existing lesson the free lesson shows. Keys only: content stays in its files."""

    course_key: str
    lesson_key: str
    section_keys: tuple[str, ...]
    question_keys: tuple[str, ...]


# Change PLAN_VERSION whenever a plan changes, so old attempts are not marked against a new plan.
PLAN_VERSION = "2026-12-28"
TRY_PLANS: dict[str, TryPlan] = {
    # Sec 1 entry: the first lesson of the Level 1 course (Primes and prime factorisation). The method
    # and its worked example, then three questions of rising difficulty from the lesson's own pool.
    # The lesson was rewritten (Dec 2026): the sections are now the index-notation explanation and
    # Example 3 (4500 and 1386; Example 2 does 1260, which is question n1-l2-016).
    "sec1": TryPlan(
        course_key="g3-sec1-math",
        lesson_key="n1-lesson-01",
        section_keys=("n1-01-prime-factorisation", "n1-01-example-3"),
        question_keys=("n1-l2-03", "n1-l2-016", "n1-l3-011"),
    ),
    # Sec 3 entry: the first lesson of the Level 2 course (Congruent figures). The core method and its
    # first worked example, then three questions from the lesson's pool that need no diagram.
    # The rewritten lesson (Dec 2026) put pictures in g2-21-method and g2-21-example, so the plan uses
    # the picture-free method steps and Example 2 (order of the letters).
    "sec3": TryPlan(
        course_key="g3-sec2-math",
        lesson_key="g2-lesson-01",
        section_keys=("g2-21-method-steps", "g2-lesson-01-example-2"),
        question_keys=("g2-l2-501", "g2-l2-509", "g2-l2-508"),
    ),
}


class TryLessonError(Exception):
    def __init__(self, code: str, message: str, status: int):
        super().__init__(message)
        self.code, self.status = code, status


# ---------------------------------------------------------------- contracts


class TryLessonStartRequest(ApiModel):
    level: Level
    lang: Lang = "en"


class TryLessonQuestionState(ApiModel):
    stable_key: str
    status: Literal["pending", "correct", "incorrect"]
    attempts: int
    question: dict[str, Any]
    hints: list[dict[str, Any]]
    solution: dict[str, Any] | None


class TryLessonView(ApiModel):
    level: Level
    lang: Lang
    status: Literal["in_progress", "finished", "claimed"]
    expires_at: datetime
    lesson_key: str
    lesson_title: str
    lesson_summary: str
    lesson_minutes: int
    unit_title: str
    sections: list[dict[str, Any]]
    questions: list[TryLessonQuestionState]
    sections_read: list[str]


class TryLessonStartResponse(TryLessonView):
    token: str


class TryLessonAnswerRequest(ApiModel):
    question_key: str = Field(pattern=r"^[a-z0-9-]{1,80}$")
    answers: dict[str, str] = Field(max_length=6)


class TryLessonPartResult(ApiModel):
    position: int
    correct: bool
    error: str | None


class TryLessonAnswerResponse(ApiModel):
    question_key: str
    correct: bool
    format_error: bool
    parts: list[TryLessonPartResult]
    attempts: int
    attempts_allowed: int
    question_finished: bool
    hints: list[dict[str, Any]]
    solution: dict[str, Any] | None


class TryLessonFinishRequest(ApiModel):
    sections_read: list[str] = Field(default_factory=list, max_length=10)


class TryLessonResult(ApiModel):
    level: Level
    lang: Lang
    lesson_key: str
    lesson_title: str
    questions_total: int
    questions_correct: int
    first_try_correct: int
    sections_read: int
    sections_total: int
    lesson_sections_total: int
    lesson_practice_total: int
    claim_code: str
    claim_expires_at: datetime


class TryLessonClaimRequest(ApiModel):
    claim_code: str = Field(min_length=8, max_length=16)


class TryLessonClaimResponse(ApiModel):
    status: Literal["claimed", "already_yours"]
    lesson_key: str
    lesson_title: str
    counted: bool
    sections_counted: int
    reason: str | None
    lesson_href: str


# ---------------------------------------------------------------- helpers


def _digest(secret: str, kind: str, value: str) -> str:
    return hmac.new(secret.encode(), f"try-lesson:{kind}:{value}".encode(), hashlib.sha256).hexdigest()


def normalise_claim_code(raw: str) -> str:
    code = "".join(character for character in raw.upper() if character.isalnum())
    return code[2:] if code.startswith("NS") and len(code) == CLAIM_LENGTH + 2 else code


def format_claim_code(code: str) -> str:
    return f"NS-{code[:4]}-{code[4:]}"


def new_claim_code() -> str:
    return "".join(secrets.choice(CLAIM_ALPHABET) for _ in range(CLAIM_LENGTH))


@dataclass(slots=True)
class ServedPlan:
    level: str
    plan: TryPlan
    lesson: Any  # LessonResponse
    unit_title: str
    sections: list[dict]
    questions: dict[str, Any]  # stable_key -> Question model
    lesson_practice_total: int


def _published(item) -> bool:
    """Visitors who are not signed in only ever see published content, even on the review
    site where drafts are allowed for signed-in reviewers."""
    return getattr(item, "status", None) == "published"


def served_plan(catalogue, level: str) -> ServedPlan:
    """Check a plan against the real content and return what may be served. 503 if it no longer fits,
    or if its lesson or any of its questions is not published yet."""

    plan = TRY_PLANS.get(level)
    if plan is None:
        raise TryLessonError("try_lesson_level_unknown", "Choose Sec 1 or Sec 3.", 422)
    unavailable = TryLessonError(
        "try_lesson_unavailable", "The free lesson is not available right now.", 503
    )
    try:
        lesson = catalogue.lesson(plan.lesson_key)
    except CatalogueError as exc:
        raise unavailable from exc
    if lesson.course_key != plan.course_key:
        raise unavailable
    report = catalogue.report_for_lesson(plan.lesson_key)
    authored = next(item for item in report.lessons if item.stable_key == plan.lesson_key)
    if not _published(authored):
        raise unavailable
    by_key = {section.stable_key: section for section in authored.sections}
    if any(key not in by_key for key in plan.section_keys):
        raise unavailable
    sections = [public_lesson_section(by_key[key]) for key in plan.section_keys]
    # A free-lesson section that points at a picture would need the signed-in picture route.
    if any('"asset_ref"' in str(section) or "'asset_ref'" in str(section) for section in sections):
        raise unavailable
    pool = next(
        (
            candidate
            for candidate in report.pools.pools
            if candidate.type == "lesson_practice" and candidate.lesson_key == plan.lesson_key
        ),
        None,
    )
    if pool is None:
        raise unavailable
    pool_keys = {item.question_key for item in pool.items}
    all_questions = {question.stable_key: question for question in catalogue.all_questions}
    questions = {}
    for key in plan.question_keys:
        question = all_questions.get(key)
        if key not in pool_keys or question is None or question.assets:
            raise unavailable
        if not _published(question):
            raise unavailable
        questions[key] = question
    unit = next(
        (candidate for candidate in report.course.units if candidate.stable_key == lesson.unit_key), None
    )
    return ServedPlan(
        level=level,
        plan=plan,
        lesson=lesson,
        unit_title=unit.title if unit else "",
        sections=sections,
        questions=questions,
        lesson_practice_total=pool.expected_question_count,
    )


def _new_question_state(served: ServedPlan) -> dict:
    return {
        key: {"revision": question.revision, "attempts": 0, "format_errors": 0, "status": "pending"}
        for key, question in served.questions.items()
    }


def _question_view(served: ServedPlan, key: str, state: dict) -> TryLessonQuestionState:
    question = served.questions[key]
    finished = state["status"] != "pending"
    wrong = state["attempts"] - (1 if state["status"] == "correct" else 0)
    return TryLessonQuestionState(
        stable_key=key,
        status=state["status"],
        attempts=state["attempts"],
        question=public_question(question),
        hints=unlocked_hints_for(question, 1) if wrong >= 1 and _has_hints(question) else [],
        solution=solution_for(question) if finished else None,
    )


def _has_hints(question) -> bool:
    return all(any(hint.stage == 1 for hint in part.hints) for part in question.parts)


def _view(served: ServedPlan, row: dict) -> dict:
    lesson = served.lesson
    return {
        "level": row["level"],
        "lang": row["lang"],
        "status": row["status"],
        "expires_at": row["expires_at"],
        "lesson_key": lesson.stable_key,
        "lesson_title": lesson.title,
        "lesson_summary": lesson.summary,
        # About a minute a section and a minute a question, never the full lesson's time.
        "lesson_minutes": len(served.sections) + len(served.questions),
        "unit_title": served.unit_title,
        "sections": served.sections,
        "questions": [
            _question_view(served, key, row["questions"][key]) for key in served.plan.question_keys
        ],
        "sections_read": list(row["sections_read"]),
    }


# ---------------------------------------------------------------- storage


class TryLessonRepository(Protocol):
    """by_token and by_claim_code yield (row, save): the row is locked until the block ends."""

    def create(self, row: dict) -> None: ...

    def by_token(self, token_sha256: str): ...

    def by_claim_code(self, code_sha256: str): ...

    def erase_expired(self) -> None: ...


class InMemoryTryLessonRepository:
    """Development and tests without PostgreSQL. Same rules, one process."""

    def __init__(self, clock=lambda: datetime.now(UTC)):
        self.rows: dict[str, dict] = {}
        self.clock = clock
        self._lock = threading.RLock()

    def create(self, row: dict) -> None:
        with self._lock:
            self.rows[row["id"]] = copy.deepcopy(row)

    @contextmanager
    def _find(self, column: str, value: str):
        with self._lock:
            row = next((item for item in self.rows.values() if item.get(column) == value), None)
            yield (copy.deepcopy(row) if row else None), self._save

    def by_token(self, token_sha256: str):
        return self._find("token_sha256", token_sha256)

    def by_claim_code(self, code_sha256: str):
        return self._find("claim_code_sha256", code_sha256)

    def _save(self, row: dict) -> None:
        with self._lock:
            self.rows[row["id"]] = copy.deepcopy(row)

    def erase_expired(self) -> None:
        now = self.clock()
        with self._lock:
            for key in [
                key
                for key, row in self.rows.items()
                if row["status"] != "claimed" and row["claim_expires_at"] <= now
            ]:
                del self.rows[key]


_COLUMNS = (
    "id, token_sha256, claim_code_sha256, level, plan_version, lesson_key, lesson_revision, lang, "
    "questions, sections_read, status, created_at, finished_at, expires_at, claim_expires_at, "
    "student_id, claimed_at"
)


class PostgresTryLessonRepository:
    def __init__(self, database_url: str):
        self.database_url = database_url

    def _connect(self):
        return connect(self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row)

    def create(self, row: dict) -> None:
        with self._connect() as connection:
            connection.execute(
                """insert into guest_lesson_attempts (id, token_sha256, claim_code_sha256, level, plan_version,
                       lesson_key, lesson_revision, lang, questions, sections_read, status, expires_at,
                       claim_expires_at, ip_sha256)
                   values (%(id)s, %(token_sha256)s, %(claim_code_sha256)s, %(level)s, %(plan_version)s,
                       %(lesson_key)s, %(lesson_revision)s, %(lang)s, %(questions)s, %(sections_read)s,
                       %(status)s, %(expires_at)s, %(claim_expires_at)s, %(ip_sha256)s)""",
                {**row, "questions": Jsonb(row["questions"])},
            )

    @contextmanager
    def _find(self, column: str, value: str):
        with self._connect() as connection:
            row = connection.execute(
                f"select {_COLUMNS} from guest_lesson_attempts where {column} = %s for update",  # noqa: S608
                (value,),
            ).fetchone()
            if row is not None:
                row["id"] = str(row["id"])
                row["student_id"] = str(row["student_id"]) if row["student_id"] else None

            def save(changed: dict) -> None:
                connection.execute(
                    """update guest_lesson_attempts set claim_code_sha256 = %(claim_code_sha256)s,
                           questions = %(questions)s, sections_read = %(sections_read)s, status = %(status)s,
                           finished_at = %(finished_at)s, claim_expires_at = %(claim_expires_at)s,
                           student_id = %(student_id)s, claimed_at = %(claimed_at)s, updated_at = now()
                       where id = %(id)s""",
                    {**changed, "questions": Jsonb(changed["questions"])},
                )

            yield row, save

    def by_token(self, token_sha256: str):
        return self._find("token_sha256", token_sha256)

    def by_claim_code(self, code_sha256: str):
        return self._find("claim_code_sha256", code_sha256)

    def erase_expired(self) -> None:
        with self._connect() as connection:
            connection.execute(
                "delete from guest_lesson_attempts where status <> 'claimed' and claim_expires_at <= now()"
            )


def try_lesson_repository(request: Request) -> TryLessonRepository:
    repository = getattr(request.app.state, "try_lesson_repository", None)
    if repository is None:
        url = request.app.state.settings.database_url
        repository = PostgresTryLessonRepository(url) if url else InMemoryTryLessonRepository()
        request.app.state.try_lesson_repository = repository
    return repository


# ---------------------------------------------------------------- the rules


@dataclass
class TryLessonService:
    catalogue: Any
    repository: TryLessonRepository
    secret: str
    clock: Any = field(default=lambda: datetime.now(UTC))
    open_levels: tuple[str, ...] = ("sec1", "sec3")

    def start(self, level: str, lang: str, ip_sha256: str | None) -> dict:
        if level in TRY_PLANS and level not in self.open_levels:
            raise TryLessonError("try_lesson_level_coming_later", "This entry level is coming later.", 422)
        served = served_plan(self.catalogue, level)
        self.repository.erase_expired()
        token = secrets.token_urlsafe(32)
        now = self.clock()
        row = {
            "id": str(uuid4()),
            "token_sha256": _digest(self.secret, "token", token),
            "claim_code_sha256": _digest(self.secret, "claim", secrets.token_hex(16)),  # Replaced on finish.
            "level": level,
            "plan_version": PLAN_VERSION,
            "lesson_key": served.lesson.stable_key,
            "lesson_revision": served.lesson.revision,
            "lang": lang,
            "questions": _new_question_state(served),
            "sections_read": [],
            "status": "in_progress",
            "created_at": now,
            "finished_at": None,
            "expires_at": now + TOKEN_LIFETIME,
            "claim_expires_at": now + TOKEN_LIFETIME,
            "student_id": None,
            "claimed_at": None,
            "ip_sha256": ip_sha256,
        }
        self.repository.create(row)
        return {**_view(served, row), "token": token}

    @contextmanager
    def _attempt(self, token: str | None):
        if not token or len(token) > 100:
            raise TryLessonError("try_lesson_token_required", "Start the free lesson first.", 401)
        with self.repository.by_token(_digest(self.secret, "token", token)) as (row, save):
            if row is None or row["expires_at"] <= self.clock():
                raise TryLessonError(
                    "try_lesson_expired", "This free lesson has ended. Start it again.", 410
                )
            if row["plan_version"] != PLAN_VERSION:
                raise TryLessonError(
                    "try_lesson_expired", "This free lesson has changed. Start it again.", 410
                )
            yield row, served_plan(self.catalogue, row["level"]), save

    def state(self, token: str | None) -> dict:
        with self._attempt(token) as (row, served, save):
            return _view(served, row)

    def answer(self, token: str | None, question_key: str, answers: dict[str, str]) -> dict:
        with self._attempt(token) as (row, served, save):
            if row["status"] == "claimed":
                raise TryLessonError("try_lesson_claimed", "This lesson is already saved to an account.", 409)
            question = served.questions.get(question_key)
            if question is None:
                raise TryLessonError("try_lesson_question_unknown", "That question is not in this lesson.", 404)
            state = row["questions"][question_key]
            if state["status"] != "pending":
                raise TryLessonError("try_lesson_question_done", "This question is finished.", 409)
            if any(len(value) > 200 for value in answers.values()):
                raise TryLessonError("try_lesson_answer_too_long", "That answer is too long.", 422)
            parts = []
            for part in question.parts:
                checked = check_answer(part.response, str(answers.get(str(part.position), "")))
                parts.append({"position": part.position, "correct": checked["correct"], "error": checked["error"]})
            format_error = any(item["error"] for item in parts)
            if format_error and state["format_errors"] < MAX_UNCOUNTED_FORMAT_ERRORS:
                # Not an attempt, and no part says whether it was right.
                state["format_errors"] += 1
                save(row)
                return {
                    "question_key": question_key,
                    "correct": False,
                    "format_error": True,
                    "parts": [
                        {"position": item["position"], "correct": False, "error": item["error"]}
                        for item in parts
                    ],
                    "attempts": state["attempts"],
                    "attempts_allowed": MAX_ATTEMPTS,
                    "question_finished": False,
                    "hints": [],
                    "solution": None,
                }
            correct = all(item["correct"] for item in parts)
            state["attempts"] += 1
            state["format_errors"] = 0
            if correct:
                state["status"] = "correct"
            elif state["attempts"] >= MAX_ATTEMPTS:
                state["status"] = "incorrect"
            save(row)
            finished = state["status"] != "pending"
            view = _question_view(served, question_key, state)
            return {
                "question_key": question_key,
                "correct": correct,
                "format_error": False,
                "parts": [{**item, "error": None} for item in parts],
                "attempts": state["attempts"],
                "attempts_allowed": MAX_ATTEMPTS,
                "question_finished": finished,
                "hints": view.hints if not finished else [],
                "solution": view.solution,
            }

    def finish(self, token: str | None, sections_read: list[str]) -> dict:
        with self._attempt(token) as (row, served, save):
            if row["status"] == "claimed":
                raise TryLessonError("try_lesson_claimed", "This lesson is already saved to an account.", 409)
            # The result is shown straight away, even with questions left: it is never held back.
            read = [key for key in served.plan.section_keys if key in set(sections_read) | set(row["sections_read"])]
            code = new_claim_code()
            now = self.clock()
            row.update(
                sections_read=read,
                status="finished",
                finished_at=row["finished_at"] or now,
                claim_code_sha256=_digest(self.secret, "claim", code),
                claim_expires_at=now + CLAIM_LIFETIME,
            )
            save(row)
            states = [row["questions"][key] for key in served.plan.question_keys]
            report = self.catalogue.report_for_lesson(served.plan.lesson_key)
            authored = next(item for item in report.lessons if item.stable_key == served.plan.lesson_key)
            return {
                "level": row["level"],
                "lang": row["lang"],
                "lesson_key": served.lesson.stable_key,
                "lesson_title": served.lesson.title,
                "questions_total": len(states),
                "questions_correct": sum(state["status"] == "correct" for state in states),
                "first_try_correct": sum(
                    state["status"] == "correct" and state["attempts"] == 1 for state in states
                ),
                "sections_read": len(read),
                "sections_total": len(served.plan.section_keys),
                "lesson_sections_total": len(authored.sections),
                "lesson_practice_total": served.lesson_practice_total,
                "claim_code": format_claim_code(code),
                "claim_expires_at": row["claim_expires_at"],
            }

    def claim(self, code: str, learner_id: str, progress) -> dict:
        normalised = normalise_claim_code(code)
        if len(normalised) != CLAIM_LENGTH or any(character not in CLAIM_ALPHABET for character in normalised):
            raise TryLessonError("try_lesson_code_invalid", "Check the code and try again.", 404)
        with self.repository.by_claim_code(_digest(self.secret, "claim", normalised)) as (row, save):
            if row is None or row["status"] == "in_progress":
                raise TryLessonError("try_lesson_code_invalid", "Check the code and try again.", 404)
            if row["status"] == "claimed" and row["student_id"] != learner_id:
                # The same answer as a wrong code: a code can't be used to learn who has it.
                raise TryLessonError("try_lesson_code_invalid", "Check the code and try again.", 404)
            if row["status"] != "claimed" and row["claim_expires_at"] <= self.clock():
                raise TryLessonError("try_lesson_code_expired", "This code has expired.", 410)
            status = "already_yours" if row["status"] == "claimed" else "claimed"
            if status == "claimed":
                row.update(status="claimed", student_id=learner_id, claimed_at=self.clock())
                save(row)
            lesson_key = row["lesson_key"]
            read = list(row["sections_read"])
        # Outside the lock: progress has its own transactions, and claiming again repeats this safely.
        counted, reason, sections = True, None, 0
        try:
            progress.start_lesson(lesson_key)
            for key in read:
                try:
                    progress.set_section_completion(lesson_key, key, completed=True)
                    sections += 1
                except ProgressError as exc:
                    if exc.code != "lesson_section_not_found":
                        raise
        except (ProgressError, CatalogueError) as exc:
            counted, reason = False, exc.code
        lesson = self.catalogue.lesson(lesson_key)
        return {
            "status": status,
            "lesson_key": lesson_key,
            "lesson_title": lesson.title,
            "counted": counted,
            "sections_counted": sections,
            "reason": reason,
            "lesson_href": f"/lessons/{lesson_key}",
        }


# ---------------------------------------------------------------- routes

router = APIRouter(prefix="/api/v1", tags=["try-lesson"])
TokenHeader = Annotated[str | None, Header(alias=TOKEN_HEADER)]


def _service(request: Request) -> TryLessonService:
    settings = request.app.state.settings
    if not settings.try_lesson_enabled:
        raise HTTPException(404, detail={"code": "try_lesson_closed", "message": "The free lesson is not open."})
    return TryLessonService(
        request.app.state.course_catalogue,
        try_lesson_repository(request),
        settings.abuse_hash_secret,
        open_levels=settings.try_lesson_levels,
    )


def _limit(request: Request, policy_key: str, raw: str) -> None:
    settings = request.app.state.settings
    if not settings.rate_limits_enabled:
        return
    policy = POLICIES[policy_key]
    decision = rate_limiter(request).consume(
        policy,
        opaque_subject(settings.abuse_hash_secret, policy.subject_kind, raw),
        request_id=current_request_id(request),
        path=request.url.path,
    )
    if not decision.allowed:
        raise HTTPException(
            429,
            detail={"code": "rate_limit_exceeded", "message": "Too many tries. Wait a little and try again."},
            headers={"Retry-After": str(decision.retry_after_seconds)},
        )


def _address(request: Request) -> str:
    """The visitor's address for IPv4, its /64 for IPv6 (one household can hold many IPv6 addresses)."""
    settings = request.app.state.settings
    address = client_ip(request, trust_proxy_headers=settings.trust_proxy_headers, proxy_secret=settings.proxy_signature_secret)
    try:
        parsed = ipaddress.ip_address(address)
    except ValueError:
        return address
    if parsed.version == 6:
        return str(ipaddress.ip_network(f"{parsed}/64", strict=False))
    return str(parsed)


def _safe(call):
    try:
        return call()
    except TryLessonError as exc:
        raise HTTPException(exc.status, detail={"code": exc.code, "message": str(exc)}) from exc


def _private(response: Response) -> None:
    response.headers["Cache-Control"] = "private, no-store"


@router.post("/try-lesson/start", operation_id="startTryLesson", response_model=TryLessonStartResponse,
             status_code=201, summary="Start the free lesson for a visitor (no sign-in)")
def start_try_lesson(body: TryLessonStartRequest, request: Request, response: Response) -> dict:
    service = _service(request)
    address = _address(request)
    _limit(request, "try_lesson_start_ip", address)
    _limit(request, "try_lesson_start_global", "all")
    _private(response)
    settings = request.app.state.settings
    result = _safe(lambda: service.start(body.level, body.lang, opaque_subject(settings.abuse_hash_secret, "ip", address)))
    LOGGER.info("try_lesson_started", extra={"request_id": current_request_id(request), "level": body.level})
    return result


@router.get("/try-lesson", operation_id="getTryLesson", response_model=TryLessonView,
            summary="Resume the visitor's free lesson")
def get_try_lesson(request: Request, response: Response, token: TokenHeader = None) -> dict:
    service = _service(request)
    # Public, and each read locks the attempt row, so it has its own IP limit (security review L3).
    _limit(request, "try_lesson_read_ip", _address(request))
    _private(response)
    return _safe(lambda: service.state(token))


@router.post("/try-lesson/answer", operation_id="answerTryLesson", response_model=TryLessonAnswerResponse,
             summary="Mark one answer in the free lesson on the server")
def answer_try_lesson(body: TryLessonAnswerRequest, request: Request, response: Response,
                      token: TokenHeader = None) -> dict:
    service = _service(request)
    _limit(request, "try_lesson_answer_ip", _address(request))
    if token:
        _limit(request, "try_lesson_answer_token", token)
    _private(response)
    return _safe(lambda: service.answer(token, body.question_key, body.answers))


@router.post("/try-lesson/finish", operation_id="finishTryLesson", response_model=TryLessonResult,
             summary="Show the result and a claim code. Never held back for sign-up")
def finish_try_lesson(body: TryLessonFinishRequest, request: Request, response: Response,
                      token: TokenHeader = None) -> dict:
    service = _service(request)
    _limit(request, "try_lesson_answer_ip", _address(request))
    _private(response)
    result = _safe(lambda: service.finish(token, body.sections_read))
    LOGGER.info("try_lesson_finished", extra={"request_id": current_request_id(request), "level": result["level"]})
    return result


@router.post("/try-lesson/claim", operation_id="claimTryLesson", response_model=TryLessonClaimResponse,
             summary="Add a finished free lesson to the signed-in student's progress")
def claim_try_lesson(body: TryLessonClaimRequest, request: Request, response: Response,
                     learner: EnrolledLearnerDependency, progress: ProgressServiceDependency) -> dict:
    service = _service(request)
    _limit(request, "try_lesson_claim_ip", _address(request))
    _limit(request, "try_lesson_claim_learner", learner.learner_id)
    _private(response)
    result = _safe(lambda: service.claim(body.claim_code, learner.learner_id, progress))
    LOGGER.info("try_lesson_claimed", extra={"request_id": current_request_id(request), "counted": result["counted"]})
    return result
