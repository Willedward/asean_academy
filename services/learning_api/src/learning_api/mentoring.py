"""Mentoring: alumni mentors, family packs, bookings, parent reports, homework, the live hour and the team's tools.

Off unless ASEAN_ACADEMY_MENTORING_ENABLED is set: every route then answers 404.

Who sees what:
- A mentor sees a child only while a session with them is booked, and for 30 days after the last one. They see the
  first name, track, learning progress, homework and reports. Never contact details, school, payments, essays or AI
  tutor chats. Every look at a child is written to mentor_student_views for the team.
- A parent sees only their linked children, and mentors' approved public profiles. Never private ratings.
- The team (content or academic admins) sees everything, including private ratings and the view log.

Sessions run on the room link the team makes for each mentor. Messages go in the family's WhatsApp group, outside the
app, so there is no chat here.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, Request
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import Field, field_validator

from . import mentoring_rules as rules
from .contracts import ApiModel
from .db import connect
from .dependencies import (
    AcademicAdminLearnerDependency,
    AdminWriteRateLimitDependency,
    LearnerDependency,
    LearnerProgressWriteRateLimitDependency,
)


class MentoringError(Exception):
    def __init__(self, code: str, message: str, status: int):
        super().__init__(message)
        self.code, self.status = code, status


# ---------------------------------------------------------------- request bodies

Language = Literal["en", "id"]
Pair = Annotated[list[Annotated[str, Field(max_length=200)]], Field(min_length=2, max_length=2)]


class AcceptInvite(ApiModel):
    full_name: str = Field(min_length=2, max_length=80)


class ProfileFields(ApiModel):
    name: str = Field(min_length=2, max_length=40)
    from_city: str = Field(min_length=2, max_length=60)
    school: str = Field(min_length=2, max_length=80)
    year: int = Field(ge=1990, le=2035)
    now: Pair
    subjects: list[Literal["maths", "english", "gat", "interview"]] = Field(min_length=1, max_length=4)
    entry: Literal["Sec 1", "Sec 3"]
    hello: Pair
    about: Annotated[list[Annotated[str, Field(max_length=900)]], Field(min_length=2, max_length=2)]
    helps: list[Pair] = Field(min_length=1, max_length=3)
    ask_me: str = Field(min_length=3, max_length=120)
    photo_url: str | None = Field(default=None, pattern=r"^https://", max_length=300)


class ProfileDraft(ApiModel):
    fields: ProfileFields
    photo_consent: bool = False
    submit: bool = False


class AgreementSign(ApiModel):
    name: str = Field(min_length=2, max_length=80)
    version: str = Field(min_length=1, max_length=40)


class Slot(ApiModel):
    weekday: int = Field(ge=0, le=6)
    start: str = Field(pattern=r"^([01]\d|2[0-3]):(00|30)$")


class Availability(ApiModel):
    time_zone: str = Field(min_length=3, max_length=64)
    max_per_week: int = Field(ge=1, le=30)
    taking_bookings: bool
    slots: list[Slot] = Field(max_length=84)
    away: list[date] = Field(max_length=120)

    @field_validator("time_zone")
    @classmethod
    def known_zone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError("Unknown time zone.") from exc
        return value


class OutcomeBody(ApiModel):
    outcome: Literal["taught", "child_absent", "mentor_absent"]


class ScoreRow(ApiModel):
    level: int = Field(ge=1, le=4)
    note: str = Field(default="", max_length=300)


class ScoreSheet(ApiModel):
    rows: dict[Literal["answering", "examples", "own_form", "clear_speaking", "being_yourself"], ScoreRow]
    keep: str = Field(default="", max_length=300)
    fix: list[Annotated[str, Field(max_length=200)]] = Field(default_factory=list, max_length=3)


class ReportBody(ApiModel):
    language: Language = "en"
    did: str = Field(default="", max_length=600)
    went_well: str = Field(default="", max_length=600)
    practise: str = Field(default="", max_length=600)
    next_step: str = Field(default="", max_length=600)
    score_sheet: ScoreSheet | None = None
    send: bool = False


class HomeworkBody(ApiModel):
    kind: Literal["lesson", "practice", "try_again"]
    lesson_key: str | None = Field(default=None, max_length=120)
    note: str | None = Field(default=None, max_length=120)
    session_id: UUID | None = None


class LiveHourAfter(ApiModel):
    came: int = Field(ge=0, le=100)
    note: str | None = Field(default=None, max_length=600)


class ConcernBody(ApiModel):
    kind: Literal["child_safety", "family", "session", "tech", "other"]
    body: str = Field(min_length=5, max_length=2000)
    session_id: UUID | None = None


class BookBody(ApiModel):
    student_id: UUID
    mentor_id: UUID
    starts_at: datetime
    kind: Literal["lesson", "interview"] = "lesson"
    family_note: str | None = Field(default=None, max_length=200)


class MoveBody(ApiModel):
    starts_at: datetime


class RatingBody(ApiModel):
    skipped: bool = False
    helpful: int | None = Field(default=None, ge=1, le=5)
    book_again: bool | None = None
    uncomfortable: bool | None = None
    note: str | None = Field(default=None, max_length=500)


class ReviewBody(ApiModel):
    mentor_id: UUID
    student_id: UUID
    body: str = Field(min_length=10, max_length=600)
    language: Language = "en"


class LiveHourSignup(ApiModel):
    questions: list[Annotated[str, Field(min_length=3, max_length=240)]] = Field(default_factory=list, max_length=3)


class InviteBody(ApiModel):
    email: str = Field(min_length=3, max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


class MentorAction(ApiModel):
    action: Literal["confirm_scholarship", "call_done", "activate", "pause", "resume", "left", "set_room"]
    room_provider: Literal["zoom", "meet"] | None = None
    room_link: str | None = Field(default=None, pattern=r"^https://", max_length=300)


class ProfileDecision(ApiModel):
    decision: Literal["approve", "return"]
    note: str | None = Field(default=None, max_length=500)


class PackBody(ApiModel):
    student_email: str = Field(min_length=3, max_length=320)
    kind: Literal["try1", "pack4", "pack8", "pack12", "interview"]
    starts_on: date | None = None
    payment_reference: str | None = Field(default=None, max_length=80)


class TeamSessionChange(ApiModel):
    action: Literal["cancel", "move"]
    starts_at: datetime | None = None


class LiveHourBody(ApiModel):
    starts_at: datetime
    topic: Pair
    plan: list[Annotated[str, Field(max_length=200)]] = Field(default_factory=list, max_length=8)
    host_id: UUID | None = None
    room_link: str | None = Field(default=None, pattern=r"^https://", max_length=300)
    max_children: int = Field(default=30, ge=1, le=100)


class ConcernClose(ApiModel):
    team_note: str | None = Field(default=None, max_length=1000)


class ReviewDecision(ApiModel):
    decision: Literal["approve", "hide"]


class PayMark(ApiModel):
    status: Literal["checked", "paid"]


# ---------------------------------------------------------------- helpers

AGREEMENT_LINES: list[tuple[str, str]] = [
    ("I teach only in sessions booked through NextScholar, on the Zoom or Google Meet link NextScholar makes.",
     "Saya hanya mengajar di sesi yang dipesan lewat NextScholar, dengan tautan Zoom atau Google Meet dari NextScholar."),
    ("I message families only in their NextScholar WhatsApp group (parent, me and a NextScholar number). "
     "I never chat with a child on my own, on any app.",
     "Saya hanya mengirim pesan ke keluarga di grup WhatsApp NextScholar mereka (orang tua, saya, dan nomor "
     "NextScholar). Saya tidak pernah mengobrol sendiri dengan anak, di aplikasi apa pun."),
    ("I don't share my phone number, social media or email with families or children.",
     "Saya tidak membagikan nomor telepon, media sosial, atau email saya kepada keluarga atau anak."),
    ("I set homework and write reports only inside the NextScholar app.",
     "Saya memberi PR dan menulis laporan hanya di dalam aplikasi NextScholar."),
    ("I write a short report for the parent after every session, within 24 hours.",
     "Saya menulis laporan singkat untuk orang tua setelah setiap sesi, dalam 24 jam."),
    ("I tell NextScholar the same day about anything that worries me about a child's safety.",
     "Saya memberi tahu NextScholar di hari yang sama tentang apa pun yang membuat saya khawatir soal keamanan anak."),
    ("For 12 months after I last teach a NextScholar family, I don't teach them privately outside NextScholar.",
     "Selama 12 bulan setelah terakhir mengajar keluarga NextScholar, saya tidak mengajar mereka secara pribadi di "
     "luar NextScholar."),
]


def _iso(value: datetime | date | None) -> str | None:
    return value.isoformat() if value is not None else None


def _profile_public(fields: dict | None, mentor_id: Any, extra: dict | None = None) -> dict:
    fields = fields or {}
    body = {
        "mentor_id": str(mentor_id),
        "name": fields.get("name") or "Mentor",
        "from_city": fields.get("from_city"),
        "school": fields.get("school"),
        "year": fields.get("year"),
        "now": fields.get("now"),
        "subjects": fields.get("subjects", []),
        "entry": fields.get("entry"),
        "hello": fields.get("hello"),
        "about": fields.get("about"),
        "helps": fields.get("helps", []),
        "ask_me": fields.get("ask_me"),
        "photo_url": fields.get("photo_url"),
    }
    if extra:
        body.update(extra)
    return body


class MentoringRepository:
    def __init__(self, database_url: str, family_time_zone: str = rules.FAMILY_TIME_ZONE,
                 clock: Callable[[], datetime] | None = None):
        self.database_url = database_url
        self.family_time_zone = family_time_zone
        self.clock = clock or (lambda: datetime.now(UTC))

    def _connect(self):
        return connect(self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row)

    def _now(self) -> datetime:
        return rules.as_utc(self.clock())

    def _today(self) -> date:
        return self._now().astimezone(ZoneInfo(self.family_time_zone)).date()

    # ------------------------------------------------ shared lookups

    def _role(self, connection, user_id: str) -> str | None:
        row = connection.execute("select role::text as role from profiles where id = %s", (user_id,)).fetchone()
        return row["role"] if row else None

    def _mentor(self, connection, user_id: str, *, lock: bool = False, as_team: bool = False) -> dict:
        row = connection.execute(
            "select * from mentors where id = %s" + (" for update" if lock else ""), (user_id,)
        ).fetchone()
        if as_team and row is not None:
            return row
        if row is None or self._role(connection, user_id) != "mentor":
            raise MentoringError("mentor_required", "Sign in with a mentor account.", 403)
        if row["status"] == "left":
            raise MentoringError("mentor_left", "This mentor account is closed. Ask the team if this is wrong.", 403)
        return row

    def _approved_profile(self, connection, mentor_id) -> dict | None:
        return connection.execute(
            """select * from mentor_profile_versions where mentor_id = %s and status = 'approved'
               order by id desc limit 1""",
            (mentor_id,),
        ).fetchone()

    def _open_profile(self, connection, mentor_id) -> dict | None:
        return connection.execute(
            """select * from mentor_profile_versions where mentor_id = %s and status in ('draft', 'pending', 'returned')
               order by id desc limit 1""",
            (mentor_id,),
        ).fetchone()

    def _mentor_names(self, connection, mentor_ids) -> dict[str, dict]:
        ids = list({str(m) for m in mentor_ids if m})
        if not ids:
            return {}
        rows = connection.execute(
            """select distinct on (mentor_id) mentor_id, fields from mentor_profile_versions
               where mentor_id = any(%s::uuid[]) and status = 'approved' order by mentor_id, id desc""",
            (ids,),
        ).fetchall()
        found = {str(r["mentor_id"]): r["fields"] for r in rows}
        return {m: found.get(m, {"name": "Mentor"}) for m in ids}

    def _session_rows(self, connection, mentor_id, student_id) -> list[tuple[str, datetime]]:
        rows = connection.execute(
            "select status, starts_at from mentoring_sessions where mentor_id = %s and student_id = %s",
            (mentor_id, student_id),
        ).fetchall()
        return [(r["status"], r["starts_at"]) for r in rows]

    def _require_sees(self, connection, mentor_id, student_id) -> None:
        if not rules.can_see_child(self._session_rows(connection, mentor_id, student_id), self._now()):
            raise MentoringError("student_not_yours", "You can see a student only while you teach them.", 404)

    def _log_view(self, connection, mentor_id, student_id, what: str) -> None:
        connection.execute(
            "insert into mentor_student_views (mentor_id, student_id, what) values (%s, %s, %s)",
            (mentor_id, student_id, what),
        )

    def _require_link(self, connection, guardian_id: str, student_id) -> None:
        if not connection.execute(
            "select 1 from guardian_links where guardian_id = %s and student_id = %s and unlinked_at is null",
            (guardian_id, student_id),
        ).fetchone():
            raise MentoringError("child_not_linked", "This child is not linked to your account.", 404)

    def _packs(self, connection, student_id) -> list[dict]:
        rows = connection.execute(
            """select p.*, (select count(*) from mentoring_sessions s where s.pack_id = p.id
                              and s.status = any(%s)) as used
               from mentoring_packs p where p.student_id = %s and p.revoked_at is null
               order by p.ends_on desc""",
            (list(rules.USES_A_SESSION), student_id),
        ).fetchall()
        today = self._today()
        result = []
        for row in rows:
            status = rules.pack_status(row["sessions_total"], row["ends_on"], row["used"], today)
            result.append({
                "pack_id": str(row["id"]), "kind": row["kind"], "starts_on": _iso(row["starts_on"]),
                "ends_on": _iso(row["ends_on"]), "total": status.total, "used": status.used, "left": status.left,
                "ended": status.ended, "started": row["starts_on"] <= today,
            })
        return result

    def _taken(self, connection, mentor_id) -> list[datetime]:
        rows = connection.execute(
            "select starts_at from mentoring_sessions where mentor_id = %s and status = any(%s) and starts_at > %s",
            (mentor_id, list(rules.USES_A_SESSION), self._now() - timedelta(days=8)),
        ).fetchall()
        return [r["starts_at"] for r in rows]

    def _free_starts(self, connection, mentor: dict, student_id=None, exclude_session=None) -> list[datetime]:
        slots = connection.execute(
            "select weekday, starts_at from mentor_weekly_slots where mentor_id = %s", (mentor["id"],)
        ).fetchall()
        away = connection.execute("select day from mentor_away_days where mentor_id = %s", (mentor["id"],)).fetchall()
        taken_rows = connection.execute(
            """select id, starts_at from mentoring_sessions where mentor_id = %s and status = any(%s)
               and starts_at > %s""",
            (mentor["id"], list(rules.USES_A_SESSION), self._now() - timedelta(days=8)),
        ).fetchall()
        taken = [r["starts_at"] for r in taken_rows if r["id"] != exclude_session]
        child = []
        if student_id is not None:
            child = [r["starts_at"] for r in connection.execute(
                "select id, starts_at from mentoring_sessions where student_id = %s and status = 'booked'",
                (student_id,),
            ).fetchall() if r["id"] != exclude_session]
        return rules.free_starts(
            slots=[(r["weekday"], r["starts_at"]) for r in slots], away=[r["day"] for r in away],
            time_zone=mentor["time_zone"], taken=taken, now=self._now(), max_per_week=mentor["max_per_week"],
            student_taken=child,
        )

    def _session_out(self, row: dict, names: dict[str, dict], *, for_family: bool, child_name: str | None = None,
                     has_report: bool | None = None) -> dict:
        mentor = names.get(str(row["mentor_id"]), {"name": "Mentor"})
        now = self._now()
        out = {
            "session_id": str(row["id"]), "student_id": str(row["student_id"]), "mentor_id": str(row["mentor_id"]) if row["mentor_id"] else None,
            "mentor_name": mentor.get("name", "Mentor"), "starts_at": _iso(row["starts_at"]),
            "minutes": row["minutes"], "kind": row["kind"], "status": row["status"],
            "family_note": row["family_note"], "moved_from": _iso(row.get("moved_from")),
            "room_open": row["status"] == "booked" and rules.room_open(row["starts_at"], row["minutes"], now),
            "room_link": row.get("room_link") if row["status"] == "booked" else None,
            "room_provider": row.get("room_provider"),
        }
        if child_name is not None:
            out["student_name"] = child_name
        if for_family:
            out["can_change"] = rules.family_can_change(row["status"], row["starts_at"], now)
            out["can_say_mentor_absent"] = rules.family_can_say_mentor_absent(
                row["status"], row["starts_at"], now, self.family_time_zone)
        else:
            out["report_due_at"] = _iso(rules.report_due_at(row["starts_at"], row["minutes"]))
            out["has_report"] = has_report
        return out

    # ------------------------------------------------ becoming a mentor

    def accept_invite(self, user, body: AcceptInvite) -> dict:
        if not user.email:
            raise MentoringError("verified_email_required", "Sign in with a verified email address.", 409)
        email = user.email.strip().casefold()
        with self._connect() as connection:
            role = self._role(connection, user.learner_id)
            if role not in (None, "mentor"):
                raise MentoringError("mentor_account_required",
                                     "This email already has a student, parent or staff account. "
                                     "Ask the team to invite another email.", 403)
            invite = connection.execute(
                """select * from mentor_invites where email = %s and revoked_at is null
                   order by (accepted_at is null) desc, created_at desc limit 1 for update""",
                (email,),
            ).fetchone()
            if invite is None or (invite["accepted_at"] is not None and str(invite["accepted_by"]) != user.learner_id):
                raise MentoringError("mentor_invite_missing", "We have no mentor invite for this email.", 404)
            connection.execute(
                """insert into profiles (id, email, role, display_name) values (%s, %s, 'mentor', %s)
                   on conflict (id) do update set display_name = excluded.display_name, updated_at = now()""",
                (user.learner_id, email, " ".join(body.full_name.split())),
            )
            connection.execute("insert into mentors (id) values (%s) on conflict (id) do nothing", (user.learner_id,))
            if invite["accepted_at"] is None:
                connection.execute(
                    "update mentor_invites set accepted_at = now(), accepted_by = %s where id = %s",
                    (user.learner_id, invite["id"]),
                )
        return self.me(user.learner_id)

    def me(self, mentor_id: str, *, as_team: bool = False) -> dict:
        with self._connect() as connection:
            mentor = self._mentor(connection, mentor_id, as_team=as_team)
            profile = connection.execute("select display_name, email from profiles where id = %s",
                                         (mentor_id,)).fetchone()
            approved = self._approved_profile(connection, mentor_id)
            open_version = self._open_profile(connection, mentor_id)
            slots = connection.execute(
                "select weekday, to_char(starts_at, 'HH24:MI') as start from mentor_weekly_slots where mentor_id = %s "
                "order by weekday, starts_at", (mentor_id,)).fetchall()
            away = connection.execute(
                "select day from mentor_away_days where mentor_id = %s and day >= %s order by day",
                (mentor_id, self._today() - timedelta(days=1))).fetchall()
            reviews = connection.execute(
                """select body, language, by_line, created_at from mentor_reviews
                   where mentor_id = %s and status = 'approved' order by created_at desc limit 20""",
                (mentor_id,)).fetchall()
            taught = connection.execute(
                "select count(*) as n from mentoring_sessions where mentor_id = %s and status in ('taught', "
                "'child_absent')", (mentor_id,)).fetchone()["n"]
        latest = open_version or approved
        steps = rules.onboarding_steps(
            has_details=bool(profile and profile["display_name"]),
            profile_status=(approved and "approved") or (open_version and open_version["status"]),
            training=mentor["training"], agreement_version=mentor["agreement_version"], has_slots=bool(slots),
        )
        return {
            "mentor_id": mentor_id,
            "full_name": profile["display_name"] if profile else None,
            "email": profile["email"] if profile else None,
            "status": mentor["status"],
            "steps": steps,
            "team_checks": {"scholarship": mentor["scholarship_confirmed_at"] is not None,
                            "call": mentor["call_done_at"] is not None},
            "ready_for_team": all(steps.values()),
            "training": {key: key in mentor["training"] for key in rules.TRAINING_KEYS},
            "agreement": {
                "version": rules.AGREEMENT_VERSION,
                "signed_version": mentor["agreement_version"],
                "signed_at": _iso(mentor["agreement_signed_at"]),
                "signed_name": mentor["agreement_name"],
                "lines": [{"en": en, "id": id_} for en, id_ in AGREEMENT_LINES],
            },
            "profile": {
                "approved": approved["fields"] if approved else None,
                "draft": latest["fields"] if latest else None,
                "status": latest["status"] if latest else None,
                "team_note": latest["team_note"] if latest else None,
                "photo_consent": bool(latest and latest["photo_consent"]),
            },
            "availability": {
                "time_zone": mentor["time_zone"], "max_per_week": mentor["max_per_week"],
                "taking_bookings": mentor["taking_bookings"],
                "slots": [dict(r) for r in slots], "away": [_iso(r["day"]) for r in away],
            },
            "room": {"provider": mentor["room_provider"], "link": mentor["room_link"]},
            "reviews": [dict(r, created_at=_iso(r["created_at"])) for r in reviews],
            "sessions_taught": taught,
            "family_time_zone": self.family_time_zone,
        }

    def tick_training(self, mentor_id: str, key: str) -> dict:
        if key not in rules.TRAINING_KEYS:
            raise MentoringError("training_unknown", "No training card with that name.", 404)
        with self._connect() as connection:
            self._mentor(connection, mentor_id, lock=True)
            connection.execute(
                "update mentors set training = training || jsonb_build_object(%s::text, now()::text), "
                "updated_at = now() where id = %s", (key, mentor_id))
        return self.me(mentor_id)

    def sign_agreement(self, mentor_id: str, body: AgreementSign) -> dict:
        if body.version != rules.AGREEMENT_VERSION:
            raise MentoringError("agreement_changed", "The agreement changed. Read it again before signing.", 409)
        with self._connect() as connection:
            self._mentor(connection, mentor_id, lock=True)
            connection.execute(
                """update mentors set agreement_version = %s, agreement_name = %s, agreement_signed_at = now(),
                   updated_at = now() where id = %s""",
                (body.version, " ".join(body.name.split()), mentor_id))
        return self.me(mentor_id)

    def save_profile(self, mentor_id: str, body: ProfileDraft) -> dict:
        if body.fields.photo_url and not body.photo_consent:
            raise MentoringError("photo_consent_required", "Tick the photo box before adding a photo.", 409)
        status = "pending" if body.submit else "draft"
        with self._connect() as connection:
            self._mentor(connection, mentor_id, lock=True)
            fields = Jsonb(body.fields.model_dump())
            current = connection.execute(
                """select id from mentor_profile_versions where mentor_id = %s and status in ('draft', 'pending')
                   order by id desc limit 1""", (mentor_id,)).fetchone()
            if current:
                connection.execute(
                    """update mentor_profile_versions set fields = %s, photo_consent = %s, status = %s, team_note = null,
                       submitted_at = case when %s then now() else null end where id = %s""",
                    (fields, body.photo_consent, status, body.submit, current["id"]))
            else:
                connection.execute(
                    """insert into mentor_profile_versions (mentor_id, fields, photo_consent, status, submitted_at)
                       values (%s, %s, %s, %s, case when %s then now() end)""",
                    (mentor_id, fields, body.photo_consent, status, body.submit))
        return self.me(mentor_id)

    def set_availability(self, mentor_id: str, body: Availability) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id, lock=True)
            connection.execute(
                """update mentors set time_zone = %s, max_per_week = %s, taking_bookings = %s, updated_at = now()
                   where id = %s""", (body.time_zone, body.max_per_week, body.taking_bookings, mentor_id))
            connection.execute("delete from mentor_weekly_slots where mentor_id = %s", (mentor_id,))
            for slot in {(s.weekday, s.start) for s in body.slots}:
                connection.execute(
                    "insert into mentor_weekly_slots (mentor_id, weekday, starts_at) values (%s, %s, %s)",
                    (mentor_id, slot[0], time.fromisoformat(slot[1])))
            connection.execute("delete from mentor_away_days where mentor_id = %s", (mentor_id,))
            for day in set(body.away):
                connection.execute("insert into mentor_away_days (mentor_id, day) values (%s, %s)", (mentor_id, day))
        return self.me(mentor_id)

    # ------------------------------------------------ the mentor's day

    def home(self, mentor_id: str) -> dict:
        now = self._now()
        with self._connect() as connection:
            mentor = self._mentor(connection, mentor_id)
            rows = connection.execute(
                """select s.*, p.display_name, r.status as report_status from mentoring_sessions s
                   join profiles p on p.id = s.student_id
                   left join mentoring_reports r on r.session_id = s.id
                   where s.mentor_id = %s and s.status <> 'cancelled' and s.starts_at > %s
                   order by s.starts_at""",
                (mentor_id, now - timedelta(days=14))).fetchall()
            hour = connection.execute(
                """select h.*, (select count(*) from live_hour_signups u where u.live_hour_id = h.id) as signed_up
                   from live_hours h where h.host_id = %s and h.status = 'scheduled' and h.starts_at > %s
                   order by h.starts_at limit 1""", (mentor_id, now - timedelta(hours=1))).fetchone()
            names = self._mentor_names(connection, [mentor_id])
        coming = [r for r in rows if r["status"] == "booked"]
        to_write = [r for r in rows if r["status"] == "taught" and r["report_status"] != "sent"]
        zone = ZoneInfo(mentor["time_zone"])
        this_week = rules.week_key(now, zone)
        mine = dict(mentor, room_link=mentor["room_link"], room_provider=mentor["room_provider"])

        def out(row, has_report=None):
            row = dict(row, room_link=mine["room_link"], room_provider=mine["room_provider"])
            return self._session_out(row, names, for_family=False, child_name=rules.first_name(row["display_name"]),
                                     has_report=has_report)

        return {
            "coming_up": [out(r) for r in coming[:6]],
            "reports_to_write": [out(r, False) for r in to_write],
            "this_week": sum(1 for r in coming if rules.week_key(r["starts_at"], zone) == this_week),
            "live_hour": self._hour_out(hour, with_room=True) if hour else None,
        }

    def sessions(self, mentor_id: str, tab: str) -> dict:
        now = self._now()
        with self._connect() as connection:
            mentor = self._mentor(connection, mentor_id)
            where = {"upcoming": "s.status = 'booked'",
                     "past": "s.status in ('taught', 'child_absent', 'mentor_absent')",
                     "cancelled": "s.status = 'cancelled'"}[tab]
            order = "asc" if tab == "upcoming" else "desc"
            rows = connection.execute(
                f"""select s.*, p.display_name, r.status as report_status from mentoring_sessions s
                    join profiles p on p.id = s.student_id left join mentoring_reports r on r.session_id = s.id
                    where s.mentor_id = %s and {where} order by s.starts_at {order} limit 100""",
                (mentor_id,)).fetchall()
            names = self._mentor_names(connection, [mentor_id])
        del now
        return {"sessions": [
            self._session_out(dict(r, room_link=mentor["room_link"], room_provider=mentor["room_provider"]), names,
                              for_family=False, child_name=rules.first_name(r["display_name"]),
                              has_report=r["report_status"] == "sent")
            for r in rows]}

    def _snapshot(self, connection, student_id) -> dict:
        person = connection.execute("select display_name, target_track from profiles where id = %s",
                                    (student_id,)).fetchone() or {}
        parent = connection.execute(
            """select p.display_name from guardian_links l join profiles p on p.id = l.guardian_id
               where l.student_id = %s and l.unlinked_at is null order by l.linked_at limit 1""",
            (student_id,)).fetchone()
        lessons = connection.execute(
            """select cl.lesson_key, coalesce(lv.title, cl.lesson_key) as title, p.state::text as state,
                      p.eventual_correct_percentage as percent, p.resolved_count, p.updated_at
               from learner_lesson_progress p join course_lessons cl on cl.id = p.lesson_id
               left join lesson_versions lv on lv.lesson_id = p.lesson_id and lv.is_current
               where p.student_id = %s order by p.updated_at desc""",
            (student_id,)).fetchall()
        retry = connection.execute(
            """select count(*) filter (where state in ('queued_for_retry', 'gave_up') and due_at is not null) as queued,
                      count(*) filter (where state in ('queued_for_retry', 'gave_up') and due_at <= now()) as due
               from question_progress where student_id = %s""",
            (student_id,)).fetchone()
        readiness = connection.execute(
            "select percentage, created_at from diagnostic_results where student_id = %s order by created_at desc limit 1",
            (student_id,)).fetchone()
        mock = connection.execute(
            """select paper_key, result, submitted_at from maths_mock_sessions where student_id = %s
               and status = 'submitted' order by submitted_at desc limit 1""",
            (student_id,)).fetchone()
        weakest = sorted((x for x in lessons if x["resolved_count"] > 0), key=lambda x: (x["percent"], x["lesson_key"]))
        learned = sum(1 for x in lessons if x["state"] in ("proficient", "mastered"))
        mock_out = None
        if mock and isinstance(mock["result"], dict):
            mock_out = {"paper_key": mock["paper_key"], "submitted_at": _iso(mock["submitted_at"]),
                        "marks": mock["result"].get("marks_awarded"), "out_of": mock["result"].get("marks_available")}
        return {
            "student_id": str(student_id),
            "first_name": rules.first_name(person.get("display_name")),
            "track": person.get("target_track"),
            "parent_first_name": rules.first_name(parent["display_name"]) if parent else None,
            "lessons_started": len(lessons),
            "lessons_learned": learned,
            "last_active_at": _iso(lessons[0]["updated_at"]) if lessons else None,
            "weakest": [{"lesson_key": x["lesson_key"], "title": x["title"], "percent": float(x["percent"]),
                         "state": x["state"]} for x in weakest[:3]],
            "try_again": {"due": retry["due"] if retry else 0, "queued": retry["queued"] if retry else 0},
            "readiness_percent": float(readiness["percentage"]) if readiness else None,
            "latest_mock": mock_out,
        }

    def _homework(self, connection, student_id) -> list[dict]:
        rows = connection.execute(
            """select h.*, (select max(p.updated_at) from learner_lesson_progress p join course_lessons cl
                             on cl.id = p.lesson_id where p.student_id = h.student_id and cl.lesson_key = h.lesson_key)
                          as worked_at
               from mentoring_homework h where h.student_id = %s order by h.set_at desc limit 30""",
            (student_id,)).fetchall()
        names = self._mentor_names(connection, [r["mentor_id"] for r in rows])
        out = []
        for r in rows:
            done_at = r["done_at"] or (r["worked_at"] if r["worked_at"] and r["worked_at"] > r["set_at"] else None)
            out.append({"homework_id": str(r["id"]), "kind": r["kind"], "lesson_key": r["lesson_key"],
                        "title": r["title"], "note": r["note"], "set_at": _iso(r["set_at"]),
                        "done": done_at is not None, "done_at": _iso(done_at),
                        "mentor_name": names.get(str(r["mentor_id"]), {}).get("name", "Mentor")})
        return out

    def _reports(self, connection, student_id, limit: int = 10) -> list[dict]:
        rows = connection.execute(
            """select r.*, s.starts_at, s.kind from mentoring_reports r join mentoring_sessions s on s.id = r.session_id
               where r.student_id = %s and r.status = 'sent' order by s.starts_at desc limit %s""",
            (student_id, limit)).fetchall()
        names = self._mentor_names(connection, [r["mentor_id"] for r in rows])
        return [{"report_id": str(r["id"]), "session_id": str(r["session_id"]), "session_at": _iso(r["starts_at"]),
                 "kind": r["kind"], "mentor_name": names.get(str(r["mentor_id"]), {}).get("name", "Mentor"),
                 "language": r["language"], "did": r["did"], "went_well": r["went_well"], "practise": r["practise"],
                 "next_step": r["next_step"], "score_sheet": r["score_sheet"], "sent_at": _iso(r["sent_at"])}
                for r in rows]

    def _homework_choices(self, connection, student_id) -> list[dict]:
        rows = connection.execute(
            """select cl.lesson_key, lv.title, cu.unit_key from course_enrolments e
               join course_units cu on cu.course_id = e.course_id
               join course_lessons cl on cl.unit_id = cu.id
               join lesson_versions lv on lv.lesson_id = cl.id and lv.is_current and lv.status = 'published'
               where e.student_id = %s and e.status = 'active' order by cu.unit_key, cl.lesson_key limit 400""",
            (student_id,)).fetchall()
        return [dict(r) for r in rows]

    def student(self, mentor_id: str, student_id: UUID) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id)
            self._require_sees(connection, mentor_id, student_id)
            self._log_view(connection, mentor_id, student_id, "student")
            sessions = connection.execute(
                """select s.*, r.status as report_status from mentoring_sessions s
                   left join mentoring_reports r on r.session_id = s.id
                   where s.student_id = %s and s.mentor_id = %s order by s.starts_at desc limit 20""",
                (student_id, mentor_id)).fetchall()
            names = self._mentor_names(connection, [mentor_id])
            return {
                "snapshot": self._snapshot(connection, student_id),
                "homework": self._homework(connection, student_id),
                "reports": self._reports(connection, student_id),
                "sessions": [self._session_out(dict(s), names, for_family=False,
                                               has_report=s["report_status"] == "sent") for s in sessions],
                "homework_choices": self._homework_choices(connection, student_id),
            }

    def students(self, mentor_id: str) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id)
            rows = connection.execute(
                """select s.student_id, p.display_name, p.target_track,
                          min(s.starts_at) filter (where s.status = 'booked' and s.starts_at > now()) as next_at,
                          max(s.starts_at) filter (where s.status in ('taught', 'child_absent')) as last_at,
                          bool_or(s.status = 'booked') as has_booked,
                          count(*) filter (where s.status in ('taught', 'child_absent')) as taught
                   from mentoring_sessions s join profiles p on p.id = s.student_id
                   where s.mentor_id = %s group by s.student_id, p.display_name, p.target_track""",
                (mentor_id,)).fetchall()
            out = []
            for r in rows:
                rows_for = [("booked", r["next_at"])] if r["has_booked"] else []
                if r["last_at"]:
                    rows_for.append(("taught", r["last_at"]))
                if not rules.can_see_child(rows_for, self._now()):
                    continue
                snap = self._snapshot(connection, r["student_id"])
                open_hw = sum(1 for h in self._homework(connection, r["student_id"]) if not h["done"])
                out.append({"student_id": str(r["student_id"]), "first_name": rules.first_name(r["display_name"]),
                            "track": r["target_track"], "next_at": _iso(r["next_at"]), "last_at": _iso(r["last_at"]),
                            "sessions_taught": r["taught"], "weakest": snap["weakest"][:1],
                            "open_homework": open_hw,
                            "visible_until": _iso(r["last_at"] + timedelta(days=rules.SEE_CHILD_DAYS))
                            if r["last_at"] and not r["has_booked"] else None})
        out.sort(key=lambda x: (x["next_at"] is None, x["next_at"] or "", x["first_name"]))
        return {"students": out}

    def _own_session(self, connection, mentor_id, session_id, *, lock=False) -> dict:
        row = connection.execute(
            "select * from mentoring_sessions where id = %s and mentor_id = %s" + (" for update" if lock else ""),
            (session_id, mentor_id)).fetchone()
        if row is None:
            raise MentoringError("session_not_found", "No session with that id.", 404)
        return row

    def session(self, mentor_id: str, session_id: UUID) -> dict:
        with self._connect() as connection:
            mentor = self._mentor(connection, mentor_id)
            row = self._own_session(connection, mentor_id, session_id)
            names = self._mentor_names(connection, [mentor_id])
            report = connection.execute("select * from mentoring_reports where session_id = %s",
                                        (session_id,)).fetchone()
            visible = rules.can_see_child(self._session_rows(connection, mentor_id, row["student_id"]), self._now())
            body: dict[str, Any] = {
                "session": self._session_out(dict(row, room_link=mentor["room_link"],
                                                  room_provider=mentor["room_provider"]),
                                             names, for_family=False,
                                             has_report=bool(report and report["status"] == "sent")),
                "report": None if report is None else {
                    "status": report["status"], "language": report["language"], "did": report["did"],
                    "went_well": report["went_well"], "practise": report["practise"],
                    "next_step": report["next_step"], "score_sheet": report["score_sheet"],
                    "sent_at": _iso(report["sent_at"]), "updated_at": _iso(report["updated_at"])},
                "can_say": {o: rules.mentor_outcome_allowed(row["status"], o, row["starts_at"], self._now())
                            for o in ("taught", "child_absent", "mentor_absent")},
                "visible": visible,
            }
            if visible:
                self._log_view(connection, mentor_id, row["student_id"], "session")
                body["snapshot"] = self._snapshot(connection, row["student_id"])
                body["homework"] = self._homework(connection, row["student_id"])
                body["reports"] = self._reports(connection, row["student_id"], 3)
                body["homework_choices"] = self._homework_choices(connection, row["student_id"])
            else:
                body["snapshot"] = {"first_name": "Student"}
        return body

    def set_outcome(self, mentor_id: str, session_id: UUID, body: OutcomeBody) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id)
            row = self._own_session(connection, mentor_id, session_id, lock=True)
            if not rules.mentor_outcome_allowed(row["status"], body.outcome, row["starts_at"], self._now()):
                raise MentoringError("outcome_not_yet",
                                     "You can say how it went once the session has started (or 10 minutes in, "
                                     "if the child didn't come).", 409)
            connection.execute("update mentoring_sessions set status = %s, outcome_at = now() where id = %s",
                               (body.outcome, session_id))
        return self.session(mentor_id, session_id)

    def save_report(self, mentor_id: str, session_id: UUID, body: ReportBody) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id)
            row = self._own_session(connection, mentor_id, session_id, lock=True)
            if row["status"] != "taught":
                raise MentoringError("report_needs_taught", "Write a report after a session you taught.", 409)
            current = connection.execute("select status from mentoring_reports where session_id = %s for update",
                                         (session_id,)).fetchone()
            if current and current["status"] == "sent":
                raise MentoringError("report_sent", "This report was sent. Ask the team to change it.", 409)
            if row["kind"] == "interview" and body.send and (
                    body.score_sheet is None or len(body.score_sheet.rows) != len(rules.SCORE_ROWS)):
                raise MentoringError("score_sheet_required", "Fill in all five rows of the score sheet first.", 422)
            if body.send and row["kind"] == "lesson" and not all(
                    x.strip() for x in (body.did, body.went_well, body.practise, body.next_step)):
                raise MentoringError("report_incomplete", "Fill in all four boxes before you send.", 422)
            sheet = Jsonb(body.score_sheet.model_dump()) if body.score_sheet else None
            connection.execute(
                """insert into mentoring_reports (session_id, mentor_id, student_id, status, language, did, went_well,
                       practise, next_step, score_sheet, sent_at)
                   values (%(s)s, %(m)s, %(c)s, %(st)s, %(l)s, %(d)s, %(w)s, %(p)s, %(n)s, %(sh)s,
                           case when %(send)s then now() end)
                   on conflict (session_id) do update set status = excluded.status, language = excluded.language,
                       did = excluded.did, went_well = excluded.went_well, practise = excluded.practise,
                       next_step = excluded.next_step, score_sheet = excluded.score_sheet,
                       sent_at = excluded.sent_at, updated_at = now()""",
                {"s": session_id, "m": mentor_id, "c": row["student_id"], "st": "sent" if body.send else "draft",
                 "l": body.language, "d": body.did.strip(), "w": body.went_well.strip(), "p": body.practise.strip(),
                 "n": body.next_step.strip(), "sh": sheet, "send": body.send})
        return self.session(mentor_id, session_id)

    def set_homework(self, mentor_id: str, student_id: UUID, body: HomeworkBody) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id)
            self._require_sees(connection, mentor_id, student_id)
            if body.kind == "try_again":
                title, key = "Try again set", None
            else:
                if not body.lesson_key:
                    raise MentoringError("lesson_required", "Pick a lesson.", 422)
                choice = next((c for c in self._homework_choices(connection, student_id)
                               if c["lesson_key"] == body.lesson_key), None)
                if choice is None:
                    raise MentoringError("lesson_not_in_course", "That lesson isn't in this student's course.", 422)
                title = ("Lesson: " if body.kind == "lesson" else "Practice: ") + choice["title"]
                key = body.lesson_key
            if body.session_id is not None:
                session = self._own_session(connection, mentor_id, body.session_id)
                # The session must be this child's too, not another child the mentor teaches (audit L5).
                if str(session["student_id"]) != str(student_id):
                    raise MentoringError("session_not_found", "No session with that id.", 404)
            connection.execute(
                """insert into mentoring_homework (student_id, mentor_id, session_id, kind, lesson_key, title, note)
                   values (%s, %s, %s, %s, %s, %s, %s)""",
                (student_id, mentor_id, body.session_id, body.kind, key, title[:160],
                 (body.note or "").strip() or None))
        return self.student(mentor_id, student_id)

    # ------------------------------------------------ live hour, pay, worries

    def _hour_out(self, row: dict, *, with_room: bool, signups: list[dict] | None = None) -> dict:
        out = {"live_hour_id": str(row["id"]), "starts_at": _iso(row["starts_at"]), "minutes": row["minutes"],
               "topic": [row["topic_en"], row["topic_id"]], "plan": row["plan"], "status": row["status"],
               "max_children": row["max_children"], "came": row["came"], "host_note": row["host_note"],
               "signed_up": row.get("signed_up"),
               "room_open": row["status"] == "scheduled" and rules.room_open(row["starts_at"], row["minutes"],
                                                                               self._now())}
        if with_room:
            out["room_link"] = row["room_link"]
        if signups is not None:
            out["signups"] = signups
        return out

    def live_hours(self, mentor_id: str) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id)
            rows = connection.execute(
                """select h.*, (select count(*) from live_hour_signups u where u.live_hour_id = h.id) as signed_up
                   from live_hours h where h.host_id = %s order by h.starts_at desc limit 40""",
                (mentor_id,)).fetchall()
        return {"live_hours": [self._hour_out(r, with_room=True) for r in rows]}

    def live_hour(self, mentor_id: str, hour_id: UUID) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id)
            row = connection.execute("select * from live_hours where id = %s and host_id = %s",
                                     (hour_id, mentor_id)).fetchone()
            if row is None:
                raise MentoringError("live_hour_not_found", "You don't host a live hour with that id.", 404)
            signups = connection.execute(
                """select p.display_name, u.questions, u.signed_up_at from live_hour_signups u
                   join profiles p on p.id = u.student_id where u.live_hour_id = %s order by u.signed_up_at""",
                (hour_id,)).fetchall()
        return self._hour_out(dict(row, signed_up=len(signups)), with_room=True, signups=[
            {"first_name": rules.first_name(s["display_name"]), "questions": s["questions"]} for s in signups])

    def live_hour_after(self, mentor_id: str, hour_id: UUID, body: LiveHourAfter) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id)
            row = connection.execute("select * from live_hours where id = %s and host_id = %s for update",
                                     (hour_id, mentor_id)).fetchone()
            if row is None:
                raise MentoringError("live_hour_not_found", "You don't host a live hour with that id.", 404)
            if rules.as_utc(row["starts_at"]) > self._now():
                raise MentoringError("live_hour_not_yet", "You can fill this in once the hour has started.", 409)
            connection.execute("update live_hours set status = 'held', came = %s, host_note = %s where id = %s",
                               (body.came, (body.note or "").strip() or None, hour_id))
        return self.live_hour(mentor_id, hour_id)

    def pay(self, mentor_id: str, *, as_team: bool = False) -> dict:
        with self._connect() as connection:
            mentor = self._mentor(connection, mentor_id, as_team=as_team)
            zone = mentor["time_zone"]
            sessions = connection.execute(
                """select s.starts_at, s.minutes, s.status, r.sent_at from mentoring_sessions s
                   left join mentoring_reports r on r.session_id = s.id
                   where s.mentor_id = %s and s.status in ('taught', 'child_absent')
                     and s.starts_at > %s""", (mentor_id, self._now() - timedelta(days=200))).fetchall()
            hours = connection.execute(
                "select starts_at from live_hours where host_id = %s and status = 'held' and starts_at > %s",
                (mentor_id, self._now() - timedelta(days=200))).fetchall()
            marks = {r["month"]: r for r in connection.execute(
                "select * from mentor_pay_months where mentor_id = %s", (mentor_id,)).fetchall()}
        months: dict[date, dict] = {}

        def month(at):
            key = rules.month_start(at, zone)
            return months.setdefault(key, {"month": _iso(key), "sessions": 0, "child_absent": 0, "live_hours": 0,
                                           "reports_on_time": 0, "reports_late": 0, "reports_missing": 0})

        for s in sessions:
            m = month(s["starts_at"])
            m["sessions" if s["status"] == "taught" else "child_absent"] += 1
            if s["status"] == "taught":
                due = rules.report_due_at(s["starts_at"], s["minutes"])
                if s["sent_at"] is None:
                    m["reports_missing"] += 1
                elif rules.as_utc(s["sent_at"]) <= due:
                    m["reports_on_time"] += 1
                else:
                    m["reports_late"] += 1
        for h in hours:
            month(h["starts_at"])["live_hours"] += 1
        this = rules.month_start(self._now(), zone)
        month_now = months.setdefault(this, {"month": _iso(this), "sessions": 0, "child_absent": 0, "live_hours": 0,
                                             "reports_on_time": 0, "reports_late": 0, "reports_missing": 0})
        del month_now
        out = []
        for key in sorted(months, reverse=True)[:6]:
            mark = marks.get(key)
            out.append(dict(months[key], status=mark["status"] if mark else "counting",
                            paid_at=_iso(mark["paid_at"]) if mark else None))
        return {"months": out, "rate": None}

    def raise_concern(self, mentor_id: str, body: ConcernBody) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id)
            student = None
            if body.session_id is not None:
                student = self._own_session(connection, mentor_id, body.session_id)["student_id"]
            connection.execute(
                """insert into mentor_concerns (mentor_id, session_id, student_id, kind, body)
                   values (%s, %s, %s, %s, %s)""", (mentor_id, body.session_id, student, body.kind, body.body.strip()))
        return self.concerns(mentor_id)

    def concerns(self, mentor_id: str) -> dict:
        with self._connect() as connection:
            self._mentor(connection, mentor_id)
            rows = connection.execute(
                """select id, kind, body, status, team_note, created_at, closed_at from mentor_concerns
                   where mentor_id = %s order by created_at desc limit 30""", (mentor_id,)).fetchall()
        return {"concerns": [dict(r, concern_id=str(r.pop("id")), created_at=_iso(r["created_at"]),
                                  closed_at=_iso(r["closed_at"])) for r in rows]}

    # ------------------------------------------------ families

    def _bookable_mentors(self, connection) -> list[dict]:
        return connection.execute(
            """select m.*, v.fields from mentors m
               join lateral (select fields from mentor_profile_versions v where v.mentor_id = m.id
                             and v.status = 'approved' order by v.id desc limit 1) v on true
               where m.status = 'active' order by m.activated_at nulls last""").fetchall()

    def public_mentors(self) -> dict:
        with self._connect() as connection:
            mentors = self._bookable_mentors(connection)
            out = []
            for m in mentors:
                reviews = connection.execute(
                    """select body, language, by_line from mentor_reviews where mentor_id = %s and status = 'approved'
                       order by created_at desc limit 6""", (m["id"],)).fetchall()
                taught = connection.execute(
                    "select count(*) as n from mentoring_sessions where mentor_id = %s and status = 'taught'",
                    (m["id"],)).fetchone()["n"]
                out.append(_profile_public(m["fields"], m["id"], {"reviews": [dict(r) for r in reviews],
                                                                 "sessions_taught": taught}))
        return {"mentors": out}

    def family(self, guardian_id: str) -> dict:
        with self._connect() as connection:
            links = connection.execute(
                """select l.student_id, p.display_name from guardian_links l join profiles p on p.id = l.student_id
                   where l.guardian_id = %s and l.unlinked_at is null order by l.linked_at""",
                (guardian_id,)).fetchall()
            children = []
            for link in links:
                sid = link["student_id"]
                sessions = connection.execute(
                    """select s.*, m.room_link, m.room_provider from mentoring_sessions s
                       join mentors m on m.id = s.mentor_id where s.student_id = %s
                       order by s.starts_at desc limit 60""", (sid,)).fetchall()
                names = self._mentor_names(connection, [s["mentor_id"] for s in sessions])
                rated = {r["session_id"] for r in connection.execute(
                    "select session_id from mentoring_ratings where student_id = %s", (sid,)).fetchall()}
                # The nth session taught with each mentor, oldest first, decides when to ask for a rating.
                nth: dict[str, int] = {}
                due = []
                for s in sorted(sessions, key=lambda x: x["starts_at"]):
                    if s["status"] != "taught":
                        continue
                    count = nth[str(s["mentor_id"])] = nth.get(str(s["mentor_id"]), 0) + 1
                    if s["id"] not in rated and rules.rating_due(count) and \
                            self._now() - rules.as_utc(s["starts_at"]) < timedelta(days=14):
                        due.append(str(s["id"]))
                children.append({
                    "student_id": str(sid), "name": link["display_name"],
                    "packs": self._packs(connection, sid),
                    "sessions": [self._session_out(dict(s), names, for_family=True) for s in sessions],
                    "reports": self._reports(connection, sid, 20),
                    "homework": self._homework(connection, sid),
                    "rating_due": due,
                })
        return {"children": children, "family_time_zone": self.family_time_zone}

    def family_mentors(self, guardian_id: str, student_id: UUID) -> dict:
        with self._connect() as connection:
            self._require_link(connection, guardian_id, student_id)
            out = []
            for m in self._bookable_mentors(connection):
                reviews = connection.execute(
                    """select body, language, by_line from mentor_reviews where mentor_id = %s and status = 'approved'
                       order by created_at desc limit 6""", (m["id"],)).fetchall()
                taught = connection.execute(
                    "select count(*) as n from mentoring_sessions where mentor_id = %s and status = 'taught'",
                    (m["id"],)).fetchone()["n"]
                free = self._free_starts(connection, m, student_id) if m["taking_bookings"] else []
                out.append(_profile_public(m["fields"], m["id"], {
                    "reviews": [dict(r) for r in reviews], "sessions_taught": taught,
                    "taking_bookings": m["taking_bookings"], "free": [_iso(t) for t in free[:40]]}))
        return {"mentors": out, "family_time_zone": self.family_time_zone}

    def _pack_for(self, connection, student_id, starts_at: datetime, kind: str) -> dict:
        day = rules.as_utc(starts_at).astimezone(ZoneInfo(self.family_time_zone)).date()
        packs = [p for p in self._packs(connection, student_id)
                 if p["left"] > 0 and p["started"] and date.fromisoformat(p["ends_on"]) > day]
        if kind == "interview":
            packs = [p for p in packs if p["kind"] == "interview"] or packs
        else:
            packs = [p for p in packs if p["kind"] != "interview"] or packs
        if not packs:
            raise MentoringError("no_sessions_left",
                                 "There are no sessions left in a pack for that day. The team can add a pack.", 409)
        return min(packs, key=lambda p: p["ends_on"])

    @staticmethod
    def _lock_child(connection, student_id) -> None:
        connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"student:{student_id}",))

    def book(self, guardian_id: str, body: BookBody) -> dict:
        starts = rules.as_utc(body.starts_at)
        with self._connect() as connection:
            self._require_link(connection, guardian_id, body.student_id)
            # Child first, then mentor (the same order everywhere): two bookings for one child with two mentors
            # must not both spend the last pack session or overlap.
            self._lock_child(connection, body.student_id)
            connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"mentor:{body.mentor_id}",))
            mentor = next((m for m in self._bookable_mentors(connection) if m["id"] == body.mentor_id), None)
            if mentor is None or not mentor["taking_bookings"]:
                raise MentoringError("mentor_not_bookable", "This mentor isn't taking bookings right now.", 409)
            if body.kind == "interview" and "interview" not in mentor["fields"].get("subjects", []):
                raise MentoringError("mentor_no_interviews", "This mentor doesn't run interview practice.", 409)
            if starts not in self._free_starts(connection, mentor, body.student_id):
                raise MentoringError("time_taken", "That time was just taken or is no longer free. Pick another.", 409)
            pack = self._pack_for(connection, body.student_id, starts, body.kind)
            row = connection.execute(
                """insert into mentoring_sessions (student_id, mentor_id, pack_id, starts_at, kind, family_note,
                       booked_by) values (%s, %s, %s, %s, %s, %s, %s) returning id""",
                (body.student_id, body.mentor_id, pack["pack_id"], starts,
                 "interview" if pack["kind"] == "interview" else body.kind,
                 (body.family_note or "").strip() or None, guardian_id)).fetchone()
        del row
        return self.family(guardian_id)

    def _family_session(self, connection, guardian_id, session_id, *, lock=True) -> dict:
        row = connection.execute("select * from mentoring_sessions where id = %s" + (" for update" if lock else ""),
                                 (session_id,)).fetchone()
        if row is None:
            raise MentoringError("session_not_found", "No session with that id.", 404)
        self._require_link(connection, guardian_id, row["student_id"])
        return row

    def family_cancel(self, guardian_id: str, session_id: UUID) -> dict:
        with self._connect() as connection:
            row = self._family_session(connection, guardian_id, session_id)
            check = rules.family_can_change(row["status"], row["starts_at"], self._now())
            if check != "ok":
                raise MentoringError(f"change_{check}", "Less than 24 hours to go. Ask in your WhatsApp group.", 409)
            connection.execute(
                "update mentoring_sessions set status = 'cancelled', cancelled_by = 'family' where id = %s",
                (session_id,))
        return self.family(guardian_id)

    def family_move(self, guardian_id: str, session_id: UUID, body: MoveBody) -> dict:
        starts = rules.as_utc(body.starts_at)
        with self._connect() as connection:
            row = self._family_session(connection, guardian_id, session_id)
            check = rules.family_can_change(row["status"], row["starts_at"], self._now())
            if check != "ok":
                raise MentoringError(f"change_{check}", "Less than 24 hours to go. Ask in your WhatsApp group.", 409)
            self._lock_child(connection, row["student_id"])
            connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"mentor:{row['mentor_id']}",))
            mentor = connection.execute("select * from mentors where id = %s", (row["mentor_id"],)).fetchone()
            if starts not in self._free_starts(connection, mentor, row["student_id"], exclude_session=row["id"]):
                raise MentoringError("time_taken", "That time was just taken or is no longer free. Pick another.", 409)
            pack = connection.execute("select ends_on from mentoring_packs where id = %s", (row["pack_id"],)).fetchone()
            if starts.astimezone(ZoneInfo(self.family_time_zone)).date() >= pack["ends_on"]:
                raise MentoringError("after_pack_end", "That day is after the pack ends.", 409)
            connection.execute(
                """update mentoring_sessions set starts_at = %s, moved_from = coalesce(moved_from, starts_at)
                   where id = %s""", (starts, session_id))
        return self.family(guardian_id)

    def family_mentor_absent(self, guardian_id: str, session_id: UUID) -> dict:
        with self._connect() as connection:
            row = self._family_session(connection, guardian_id, session_id)
            if not rules.family_can_say_mentor_absent(row["status"], row["starts_at"], self._now(),
                                                      self.family_time_zone):
                raise MentoringError("mentor_absent_not_now",
                                     "You can say this from 10 minutes after the start until the next day.", 409)
            connection.execute(
                "update mentoring_sessions set status = 'mentor_absent', outcome_at = now() where id = %s",
                (session_id,))
        return self.family(guardian_id)

    def rate(self, guardian_id: str, session_id: UUID, body: RatingBody) -> dict:
        if not body.skipped and None in (body.helpful, body.book_again, body.uncomfortable):
            raise MentoringError("rating_incomplete", "Answer the three questions, or skip.", 422)
        with self._connect() as connection:
            row = self._family_session(connection, guardian_id, session_id, lock=False)
            if row["status"] != "taught":
                raise MentoringError("rating_needs_taught", "You can rate a session after it happened.", 409)
            connection.execute(
                """insert into mentoring_ratings (session_id, student_id, guardian_id, skipped, helpful, book_again,
                       uncomfortable, note) values (%s, %s, %s, %s, %s, %s, %s, %s)
                   on conflict (session_id) do nothing""",
                (session_id, row["student_id"], guardian_id, body.skipped,
                 None if body.skipped else body.helpful, None if body.skipped else body.book_again,
                 None if body.skipped else body.uncomfortable, (body.note or "").strip() or None))
        return self.family(guardian_id)

    def review(self, guardian_id: str, body: ReviewBody) -> dict:
        with self._connect() as connection:
            self._require_link(connection, guardian_id, body.student_id)
            if not connection.execute(
                    "select 1 from mentoring_sessions where student_id = %s and mentor_id = %s and status = 'taught'",
                    (body.student_id, body.mentor_id)).fetchone():
                raise MentoringError("review_needs_session", "You can review a mentor after a session with them.", 409)
            track = connection.execute("select target_track from profiles where id = %s",
                                       (body.student_id,)).fetchone()
            level = "Sec 3" if track and "3" in (track["target_track"] or "") else "Sec 1"
            by_line = f"Parent of a {level} student" if body.language == "en" else f"Orang tua siswa {level}"
            connection.execute(
                """insert into mentor_reviews (mentor_id, student_id, guardian_id, body, language, by_line)
                   values (%s, %s, %s, %s, %s, %s)""",
                (body.mentor_id, body.student_id, guardian_id, body.body.strip(), body.language, by_line))
        return {"ok": True}

    # ------------------------------------------------ the child

    def student_view(self, student_id: str) -> dict:
        now = self._now()
        with self._connect() as connection:
            nxt = connection.execute(
                """select s.*, m.room_link, m.room_provider from mentoring_sessions s join mentors m on m.id = s.mentor_id
                   where s.student_id = %s and s.status = 'booked' and s.starts_at > %s
                   order by s.starts_at limit 1""", (student_id, now - timedelta(hours=1))).fetchone()
            last = connection.execute(
                """select mentor_id from mentoring_sessions where student_id = %s and status <> 'cancelled'
                   order by starts_at desc limit 1""", (student_id,)).fetchone()
            mentor_id = (nxt or last or {}).get("mentor_id")
            mentor = None
            if mentor_id:
                names = self._mentor_names(connection, [mentor_id])
                f = names[str(mentor_id)]
                mentor = {"mentor_id": str(mentor_id), "name": f.get("name", "Mentor"), "ask_me": f.get("ask_me"),
                          "photo_url": f.get("photo_url"), "school": f.get("school")}
            hours = connection.execute(
                """select h.*, (select count(*) from live_hour_signups u where u.live_hour_id = h.id) as signed_up,
                          (select questions from live_hour_signups u where u.live_hour_id = h.id
                             and u.student_id = %s) as mine
                   from live_hours h where h.status = 'scheduled' and h.starts_at > %s
                   order by h.starts_at limit 4""", (student_id, now - timedelta(hours=1))).fetchall()
            homework = self._homework(connection, student_id)
            names = self._mentor_names(connection, [nxt["mentor_id"]]) if nxt else {}
        return {
            "mentor": mentor,
            "next_session": self._session_out(dict(nxt), names, for_family=True) if nxt else None,
            "homework": homework,
            "live_hours": [dict(self._hour_out(h, with_room=h["mine"] is not None),
                                signed_up_me=h["mine"] is not None, my_questions=h["mine"] or []) for h in hours],
        }

    def homework_done(self, student_id: str, homework_id: UUID) -> dict:
        with self._connect() as connection:
            if connection.execute(
                    "update mentoring_homework set done_at = coalesce(done_at, now()) where id = %s and student_id = %s "
                    "returning id", (homework_id, student_id)).fetchone() is None:
                raise MentoringError("homework_not_found", "No homework with that id.", 404)
        return self.student_view(student_id)

    def live_hour_signup(self, student_id: str, hour_id: UUID, body: LiveHourSignup | None) -> dict:
        with self._connect() as connection:
            if self._role(connection, student_id) != "student":
                raise MentoringError("student_required", "Only a student can sign up for the live hour.", 403)
            hour = connection.execute("select * from live_hours where id = %s for update", (hour_id,)).fetchone()
            if hour is None or hour["status"] != "scheduled":
                raise MentoringError("live_hour_not_found", "No live hour with that id.", 404)
            if body is None:
                connection.execute("delete from live_hour_signups where live_hour_id = %s and student_id = %s",
                                   (hour_id, student_id))
            else:
                count = connection.execute("select count(*) as n from live_hour_signups where live_hour_id = %s "
                                           "and student_id <> %s", (hour_id, student_id)).fetchone()["n"]
                if count >= hour["max_children"]:
                    raise MentoringError("live_hour_full", "This live hour is full. Try the next one.", 409)
                connection.execute(
                    """insert into live_hour_signups (live_hour_id, student_id, questions) values (%s, %s, %s)
                       on conflict (live_hour_id, student_id) do update set questions = excluded.questions""",
                    (hour_id, student_id, Jsonb([q.strip() for q in body.questions])))
        return self.student_view(student_id)

    # ------------------------------------------------ the team

    def admin_overview(self) -> dict:
        now = self._now()
        with self._connect() as connection:
            mentors = connection.execute(
                """select m.*, p.display_name, p.email,
                          (select count(*) from mentoring_sessions s where s.mentor_id = m.id and s.status = 'taught')
                              as taught,
                          (select count(*) from mentoring_sessions s left join mentoring_reports r on r.session_id = s.id
                             where s.mentor_id = m.id and s.status = 'taught' and coalesce(r.status, '') <> 'sent'
                               and s.starts_at + make_interval(mins => s.minutes) + interval '24 hours' < %s)
                              as late_reports,
                          (select v.status from mentor_profile_versions v where v.mentor_id = m.id
                             order by v.id desc limit 1) as profile_status,
                          (select v.fields ->> 'name' from mentor_profile_versions v where v.mentor_id = m.id
                             order by v.id desc limit 1) as shown_name,
                          (select count(*) from mentor_weekly_slots w where w.mentor_id = m.id) as slot_count
                   from mentors m join profiles p on p.id = m.id order by m.created_at""", (now,)).fetchall()
            invites = connection.execute(
                """select id, email, created_at from mentor_invites where accepted_at is null and revoked_at is null
                   order by created_at desc""").fetchall()
            pending = connection.execute(
                """select v.id, v.mentor_id, v.fields, v.photo_consent, v.submitted_at, p.display_name
                   from mentor_profile_versions v join profiles p on p.id = v.mentor_id
                   where v.status = 'pending' order by v.submitted_at""").fetchall()
            concerns = connection.execute(
                """select c.*, p.display_name as mentor_name, s.display_name as student_name
                   from mentor_concerns c join profiles p on p.id = c.mentor_id
                   left join profiles s on s.id = c.student_id
                   where c.status = 'open' order by c.created_at""").fetchall()
            reviews = connection.execute(
                """select r.*, (select v.fields ->> 'name' from mentor_profile_versions v where v.mentor_id = r.mentor_id
                                order by v.id desc limit 1) as mentor_name
                   from mentor_reviews r where r.status = 'pending' order by r.created_at""").fetchall()
            needs = connection.execute(
                """select s.*, p.display_name from mentoring_sessions s join profiles p on p.id = s.student_id
                   left join mentoring_reports r on r.session_id = s.id
                   where (s.status = 'mentor_absent' and s.outcome_at > %s)
                      or (s.status = 'taught' and coalesce(r.status, '') <> 'sent'
                          and s.starts_at + make_interval(mins => s.minutes) + interval '24 hours' < %s)
                      or (s.status = 'booked' and s.starts_at < %s)
                   order by s.starts_at desc limit 50""",
                (now - timedelta(days=14), now, now - timedelta(hours=3))).fetchall()
            hours = connection.execute(
                """select h.*, (select count(*) from live_hour_signups u where u.live_hour_id = h.id) as signed_up
                   from live_hours h where h.starts_at > %s order by h.starts_at limit 20""",
                (now - timedelta(days=7),)).fetchall()
            names = self._mentor_names(connection, [s["mentor_id"] for s in needs]
                                       + [h["host_id"] for h in hours if h["host_id"]])
        steps_for = []
        for m in mentors:
            steps_for.append({
                "mentor_id": str(m["id"]), "full_name": m["display_name"], "email": m["email"],
                "shown_name": m["shown_name"], "status": m["status"], "taking_bookings": m["taking_bookings"],
                "sessions_taught": m["taught"], "late_reports": m["late_reports"], "profile_status": m["profile_status"],
                "steps": rules.onboarding_steps(has_details=bool(m["display_name"]),
                                                profile_status=m["profile_status"], training=m["training"],
                                                agreement_version=m["agreement_version"],
                                                has_slots=m["slot_count"] > 0),
                "team_checks": {"scholarship": m["scholarship_confirmed_at"] is not None,
                                "call": m["call_done_at"] is not None},
                "room": {"provider": m["room_provider"], "link": m["room_link"]},
            })
        return {
            "mentors": steps_for,
            "invites": [{"invite_id": str(i["id"]), "email": i["email"], "created_at": _iso(i["created_at"])}
                        for i in invites],
            "profiles_to_check": [{"version_id": v["id"], "mentor_id": str(v["mentor_id"]),
                                   "full_name": v["display_name"], "fields": v["fields"],
                                   "photo_consent": v["photo_consent"], "submitted_at": _iso(v["submitted_at"])}
                                  for v in pending],
            "concerns": [{"concern_id": str(c["id"]), "kind": c["kind"], "body": c["body"],
                          "mentor_name": c["mentor_name"], "student_name": c["student_name"],
                          "session_id": str(c["session_id"]) if c["session_id"] else None,
                          "created_at": _iso(c["created_at"])} for c in concerns],
            "reviews_to_check": [{"review_id": str(r["id"]), "mentor_name": r["mentor_name"], "body": r["body"],
                                  "by_line": r["by_line"], "language": r["language"],
                                  "created_at": _iso(r["created_at"])} for r in reviews],
            "sessions_needing_team": [dict(self._session_out(dict(s), names, for_family=False),
                                           student_name=s["display_name"]) for s in needs],
            "live_hours": [dict(self._hour_out(h, with_room=True),
                                host_name=names.get(str(h["host_id"]), {}).get("name") if h["host_id"] else None,
                                host_id=str(h["host_id"]) if h["host_id"] else None) for h in hours],
            "packs": {k: {"sessions": v[0], "days": v[1]} for k, v in rules.PACKS.items()},
        }

    def admin_mentor(self, mentor_id: UUID) -> dict:
        with self._connect() as connection:
            if connection.execute("select 1 from mentors where id = %s", (mentor_id,)).fetchone() is None:
                raise MentoringError("mentor_not_found", "No mentor with that id.", 404)
            ratings = connection.execute(
                """select r.helpful, r.book_again, r.uncomfortable, r.note, r.skipped, r.created_at, s.starts_at
                   from mentoring_ratings r join mentoring_sessions s on s.id = r.session_id
                   where s.mentor_id = %s order by r.created_at desc limit 50""", (mentor_id,)).fetchall()
            views = connection.execute(
                """select v.what, v.viewed_at, p.display_name from mentor_student_views v
                   join profiles p on p.id = v.student_id where v.mentor_id = %s
                   order by v.viewed_at desc limit 50""", (mentor_id,)).fetchall()
            sessions = connection.execute(
                """select s.*, p.display_name from mentoring_sessions s join profiles p on p.id = s.student_id
                   where s.mentor_id = %s order by s.starts_at desc limit 50""", (mentor_id,)).fetchall()
            names = self._mentor_names(connection, [mentor_id])
        body = self.me(str(mentor_id), as_team=True)
        rated = [r for r in ratings if not r["skipped"]]
        body["private_ratings"] = {
            "count": len(rated), "skipped": len(ratings) - len(rated),
            "helpful_average": round(sum(r["helpful"] for r in rated) / len(rated), 2) if rated else None,
            "book_again": sum(1 for r in rated if r["book_again"]),
            "uncomfortable": sum(1 for r in rated if r["uncomfortable"]),
            "notes": [{"note": r["note"], "at": _iso(r["created_at"])} for r in rated if r["note"]][:10],
        }
        body["views"] = [{"what": v["what"], "student_name": v["display_name"], "at": _iso(v["viewed_at"])}
                         for v in views]
        body["sessions"] = [dict(self._session_out(dict(s), names, for_family=False), student_name=s["display_name"])
                            for s in sessions]
        body["pay"] = self.pay(str(mentor_id), as_team=True)["months"]
        return body

    def invite(self, admin_id: str, body: InviteBody) -> dict:
        email = body.email.strip().casefold()
        with self._connect() as connection:
            if connection.execute("select 1 from profiles where lower(email) = %s and role::text <> 'mentor'",
                                  (email,)).fetchone():
                raise MentoringError("email_has_account",
                                     "This email already has a student, parent or staff account.", 409)
            connection.execute(
                """insert into mentor_invites (email, invited_by) values (%s, %s)
                   on conflict (email) where accepted_at is null and revoked_at is null do nothing""",
                (email, admin_id))
        return self.admin_overview()

    def revoke_invite(self, invite_id: UUID) -> dict:
        with self._connect() as connection:
            connection.execute("update mentor_invites set revoked_at = now() where id = %s and accepted_at is null",
                               (invite_id,))
        return self.admin_overview()

    def mentor_action(self, mentor_id: UUID, body: MentorAction) -> dict:
        with self._connect() as connection:
            row = connection.execute("select * from mentors where id = %s for update", (mentor_id,)).fetchone()
            if row is None:
                raise MentoringError("mentor_not_found", "No mentor with that id.", 404)
            if body.action == "confirm_scholarship":
                connection.execute("update mentors set scholarship_confirmed_at = now(), updated_at = now() "
                                   "where id = %s", (mentor_id,))
            elif body.action == "call_done":
                connection.execute("update mentors set call_done_at = now(), updated_at = now() where id = %s",
                                   (mentor_id,))
            elif body.action == "set_room":
                if not body.room_link or not body.room_provider:
                    raise MentoringError("room_required", "Give the room link and whether it is Zoom or Meet.", 422)
                connection.execute("update mentors set room_link = %s, room_provider = %s, updated_at = now() "
                                   "where id = %s", (body.room_link, body.room_provider, mentor_id))
            elif body.action == "activate":
                me = self.me(str(mentor_id), as_team=True)
                missing = [k for k, ok in me["steps"].items() if not ok] + \
                    [k for k, ok in me["team_checks"].items() if not ok]
                if not me["profile"]["approved"]:
                    missing.append("approved_profile")
                if not row["room_link"]:
                    missing.append("room")
                if missing:
                    raise MentoringError("mentor_not_ready", "Not ready yet: " + ", ".join(sorted(set(missing))) + ".",
                                         409)
                connection.execute("update mentors set status = 'active', activated_at = coalesce(activated_at, now()),"
                                   " updated_at = now() where id = %s", (mentor_id,))
            else:
                status = {"pause": "paused", "resume": "active", "left": "left"}[body.action]
                if body.action == "resume" and row["activated_at"] is None:
                    raise MentoringError("mentor_not_ready", "Make the mentor active first.", 409)
                connection.execute("update mentors set status = %s, updated_at = now() where id = %s",
                                   (status, mentor_id))
        return self.admin_mentor(mentor_id)

    def decide_profile(self, admin_id: str, version_id: int, body: ProfileDecision) -> dict:
        with self._connect() as connection:
            row = connection.execute("select * from mentor_profile_versions where id = %s and status = 'pending' "
                                     "for update", (version_id,)).fetchone()
            if row is None:
                raise MentoringError("profile_not_pending", "No profile edit waiting with that id.", 404)
            connection.execute(
                """update mentor_profile_versions set status = %s, team_note = %s, decided_at = now(), decided_by = %s
                   where id = %s""",
                ("approved" if body.decision == "approve" else "returned", body.note, admin_id, version_id))
        return self.admin_overview()

    def add_pack(self, admin_id: str, body: PackBody) -> dict:
        email = body.student_email.strip().casefold()
        starts = body.starts_on or self._today()
        with self._connect() as connection:
            student = connection.execute("select id from profiles where lower(email) = %s and role::text = 'student'",
                                         (email,)).fetchone()
            if student is None:
                raise MentoringError("student_not_found", "No student account with that email.", 404)
            sessions, _ = rules.PACKS[body.kind]
            row = connection.execute(
                """insert into mentoring_packs (student_id, kind, sessions_total, starts_on, ends_on,
                       payment_reference, added_by) values (%s, %s, %s, %s, %s, %s, %s) returning id""",
                (student["id"], body.kind, sessions, starts, rules.pack_end(body.kind, starts),
                 body.payment_reference, admin_id)).fetchone()
        return {"pack_id": str(row["id"]), "student_id": str(student["id"])}

    def team_change(self, session_id: UUID, body: TeamSessionChange) -> dict:
        with self._connect() as connection:
            row = connection.execute("select * from mentoring_sessions where id = %s for update",
                                     (session_id,)).fetchone()
            if row is None or row["status"] != "booked":
                raise MentoringError("session_not_booked", "Only a booked session can be changed.", 409)
            if body.action == "cancel":
                connection.execute("update mentoring_sessions set status = 'cancelled', cancelled_by = 'team' "
                                   "where id = %s", (session_id,))
            else:
                if body.starts_at is None:
                    raise MentoringError("time_required", "Give the new time.", 422)
                connection.execute(
                    """update mentoring_sessions set starts_at = %s, moved_from = coalesce(moved_from, starts_at)
                       where id = %s""", (rules.as_utc(body.starts_at), session_id))
        return self.admin_overview()

    def create_live_hour(self, admin_id: str, body: LiveHourBody) -> dict:
        with self._connect() as connection:
            if body.host_id and connection.execute("select 1 from mentors where id = %s and status = 'active'",
                                                   (body.host_id,)).fetchone() is None:
                raise MentoringError("host_not_active", "Pick an active mentor to host.", 409)
            connection.execute(
                """insert into live_hours (starts_at, topic_en, topic_id, plan, host_id, room_link, max_children,
                       created_by) values (%s, %s, %s, %s, %s, %s, %s, %s)""",
                (rules.as_utc(body.starts_at), body.topic[0], body.topic[1], Jsonb(body.plan), body.host_id,
                 body.room_link, body.max_children, admin_id))
        return self.admin_overview()

    def close_concern(self, concern_id: UUID, body: ConcernClose) -> dict:
        with self._connect() as connection:
            if connection.execute(
                    "update mentor_concerns set status = 'closed', closed_at = now(), team_note = %s "
                    "where id = %s and status = 'open' returning id", (body.team_note, concern_id)).fetchone() is None:
                raise MentoringError("concern_not_open", "No open worry with that id.", 404)
        return self.admin_overview()

    def decide_review(self, review_id: UUID, body: ReviewDecision) -> dict:
        with self._connect() as connection:
            connection.execute("update mentor_reviews set status = %s, decided_at = now() where id = %s",
                               ("approved" if body.decision == "approve" else "hidden", review_id))
        return self.admin_overview()

    def mark_pay(self, mentor_id: UUID, month: date, body: PayMark) -> dict:
        if month.day != 1:
            raise MentoringError("month_start_required", "Use the first day of the month.", 422)
        with self._connect() as connection:
            connection.execute(
                """insert into mentor_pay_months (mentor_id, month, status, paid_at)
                   values (%s, %s, %s, case when %s = 'paid' then now() end)
                   on conflict (mentor_id, month) do update set status = excluded.status,
                       paid_at = excluded.paid_at""", (mentor_id, month, body.status, body.status))
        return self.admin_mentor(mentor_id)


# ---------------------------------------------------------------- routes


def _enabled(request: Request) -> None:
    if not getattr(request.app.state.settings, "mentoring_enabled", False):
        raise HTTPException(404, detail={"code": "not_found", "message": "Not found."})


Enabled = Depends(_enabled)
router = APIRouter(prefix="/api/v1", tags=["mentoring"], dependencies=[Enabled])
admin_router = APIRouter(prefix="/api/v1/admin/mentoring", tags=["mentoring admin"], dependencies=[Enabled])


def _repository(request: Request) -> MentoringRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(503, detail={"code": "mentoring_unavailable", "message": "Mentoring is unavailable."})
    clock = getattr(request.app.state, "mentoring_clock", None)
    return MentoringRepository(settings.database_url, settings.learner_timezone, clock)


Repo = Annotated[MentoringRepository, Depends(_repository)]


def _safe(call):
    try:
        return call()
    except MentoringError as exc:
        raise HTTPException(exc.status, detail={"code": exc.code, "message": str(exc)}) from exc


# The mentor's own app
@router.post("/mentor/accept-invite", operation_id="acceptMentorInvite", summary="Become a mentor with an invited email")
def accept_invite(body: AcceptInvite, repo: Repo, learner: LearnerDependency,
                  _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.accept_invite(learner, body))


@router.get("/mentor/me", operation_id="getMentor", summary="The mentor's steps, profile, free times and room")
def get_mentor(repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.me(learner.learner_id))


@router.put("/mentor/me/training/{key}", operation_id="tickMentorTraining", summary="Tick a training card as read")
def tick_training(key: str, repo: Repo, learner: LearnerDependency,
                  _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.tick_training(learner.learner_id, key))


@router.post("/mentor/me/agreement", operation_id="signMentorAgreement", summary="Sign the mentor agreement")
def sign_agreement(body: AgreementSign, repo: Repo, learner: LearnerDependency,
                   _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.sign_agreement(learner.learner_id, body))


@router.put("/mentor/me/profile", operation_id="saveMentorProfile",
            summary="Save the profile as a draft, or send it to the team to check")
def save_profile(body: ProfileDraft, repo: Repo, learner: LearnerDependency,
                 _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.save_profile(learner.learner_id, body))


@router.put("/mentor/me/availability", operation_id="setMentorAvailability",
            summary="Weekly free times, away days, time zone and the weekly limit")
def set_availability(body: Availability, repo: Repo, learner: LearnerDependency,
                     _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.set_availability(learner.learner_id, body))


@router.get("/mentor/home", operation_id="getMentorHome", summary="Coming up, reports to write and the next live hour")
def mentor_home(repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.home(learner.learner_id))


@router.get("/mentor/sessions", operation_id="listMentorSessions", summary="The mentor's sessions")
def mentor_sessions(repo: Repo, learner: LearnerDependency,
                    tab: Literal["upcoming", "past", "cancelled"] = "upcoming") -> dict:
    return _safe(lambda: repo.sessions(learner.learner_id, tab))


@router.get("/mentor/sessions/{session_id}", operation_id="getMentorSession",
            summary="One session: the child's snapshot while the mentor may see it, the report and homework")
def mentor_session(session_id: UUID, repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.session(learner.learner_id, session_id))


@router.post("/mentor/sessions/{session_id}/outcome", operation_id="setMentorSessionOutcome",
             summary="Taught, the child didn't come, or the mentor couldn't make it")
def mentor_outcome(session_id: UUID, body: OutcomeBody, repo: Repo, learner: LearnerDependency,
                   _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.set_outcome(learner.learner_id, session_id, body))


@router.put("/mentor/sessions/{session_id}/report", operation_id="saveMentorReport",
            summary="Save the parent report as a draft, or send it")
def mentor_report(session_id: UUID, body: ReportBody, repo: Repo, learner: LearnerDependency,
                  _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.save_report(learner.learner_id, session_id, body))


@router.get("/mentor/students", operation_id="listMentorStudents", summary="Children the mentor teaches now")
def mentor_students(repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.students(learner.learner_id))


@router.get("/mentor/students/{student_id}", operation_id="getMentorStudent", summary="One child's snapshot")
def mentor_student(student_id: UUID, repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.student(learner.learner_id, student_id))


@router.post("/mentor/students/{student_id}/homework", operation_id="setMentorHomework",
             summary="Set a lesson, its practice or a Try again set")
def mentor_homework(student_id: UUID, body: HomeworkBody, repo: Repo, learner: LearnerDependency,
                    _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.set_homework(learner.learner_id, student_id, body))


@router.get("/mentor/live-hours", operation_id="listMentorLiveHours", summary="Live hours the mentor hosts")
def mentor_live_hours(repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.live_hours(learner.learner_id))


@router.get("/mentor/live-hours/{hour_id}", operation_id="getMentorLiveHour",
            summary="Who signed up (first names) and their questions")
def mentor_live_hour(hour_id: UUID, repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.live_hour(learner.learner_id, hour_id))


@router.post("/mentor/live-hours/{hour_id}/after", operation_id="saveMentorLiveHourAfter",
             summary="How many came and a note to the team")
def mentor_live_hour_after(hour_id: UUID, body: LiveHourAfter, repo: Repo, learner: LearnerDependency,
                           _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.live_hour_after(learner.learner_id, hour_id, body))


@router.get("/mentor/pay", operation_id="getMentorPay", summary="Sessions and live hours counted each month")
def mentor_pay(repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.pay(learner.learner_id))


@router.get("/mentor/concerns", operation_id="listMentorConcerns", summary="Worries the mentor told the team about")
def mentor_concerns(repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.concerns(learner.learner_id))


@router.post("/mentor/concerns", operation_id="raiseMentorConcern", summary="Tell the team about a worry")
def mentor_concern(body: ConcernBody, repo: Repo, learner: LearnerDependency,
                   _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.raise_concern(learner.learner_id, body))


# Families
@router.get("/mentors", operation_id="listPublicMentors", summary="Active mentors' approved public profiles")
def public_mentors(repo: Repo) -> dict:
    return _safe(repo.public_mentors)


@router.get("/parent/mentoring", operation_id="getFamilyMentoring",
            summary="Each linked child's packs, sessions, reports and homework")
def family(repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.family(learner.learner_id))


@router.get("/parent/mentoring/mentors", operation_id="listFamilyMentors",
            summary="Mentors a family can book for a child, with free times")
def family_mentors(student_id: UUID, repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.family_mentors(learner.learner_id, student_id))


@router.post("/parent/mentoring/sessions", operation_id="bookMentoringSession", summary="Book a session from a pack")
def book(body: BookBody, repo: Repo, learner: LearnerDependency,
         _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.book(learner.learner_id, body))


@router.post("/parent/mentoring/sessions/{session_id}/cancel", operation_id="cancelMentoringSession",
             summary="Cancel up to 24 hours before: the session goes back to the pack")
def cancel(session_id: UUID, repo: Repo, learner: LearnerDependency,
           _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.family_cancel(learner.learner_id, session_id))


@router.post("/parent/mentoring/sessions/{session_id}/move", operation_id="moveMentoringSession",
             summary="Move up to 24 hours before")
def move(session_id: UUID, body: MoveBody, repo: Repo, learner: LearnerDependency,
         _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.family_move(learner.learner_id, session_id, body))


@router.post("/parent/mentoring/sessions/{session_id}/mentor-absent", operation_id="sayMentorAbsent",
             summary="The mentor didn't come: the session goes back to the pack and the team is told")
def mentor_absent(session_id: UUID, repo: Repo, learner: LearnerDependency,
                  _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.family_mentor_absent(learner.learner_id, session_id))


@router.put("/parent/mentoring/sessions/{session_id}/rating", operation_id="rateMentoringSession",
            summary="The private three-question rating, or skip it")
def rate(session_id: UUID, body: RatingBody, repo: Repo, learner: LearnerDependency,
         _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.rate(learner.learner_id, session_id, body))


@router.post("/parent/mentoring/reviews", operation_id="writeMentorReview",
             summary="A written review; shown after the team approves it")
def review(body: ReviewBody, repo: Repo, learner: LearnerDependency,
           _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.review(learner.learner_id, body))


# The child
@router.get("/me/mentoring", operation_id="getMyMentoring", summary="My mentor, next session, homework, live hours")
def my_mentoring(repo: Repo, learner: LearnerDependency) -> dict:
    return _safe(lambda: repo.student_view(learner.learner_id))


@router.post("/me/mentoring/homework/{homework_id}/done", operation_id="markMentorHomeworkDone",
             summary="Tick homework as done")
def my_homework_done(homework_id: UUID, repo: Repo, learner: LearnerDependency,
                     _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.homework_done(learner.learner_id, homework_id))


@router.put("/me/live-hours/{hour_id}/signup", operation_id="signUpForLiveHour",
            summary="Sign up for a live hour, with up to three questions")
def live_signup(hour_id: UUID, body: LiveHourSignup, repo: Repo, learner: LearnerDependency,
                _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.live_hour_signup(learner.learner_id, hour_id, body))


@router.delete("/me/live-hours/{hour_id}/signup", operation_id="leaveLiveHour", summary="Stop going to a live hour")
def live_leave(hour_id: UUID, repo: Repo, learner: LearnerDependency,
               _rate_limit: LearnerProgressWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.live_hour_signup(learner.learner_id, hour_id, None))


# The team. Academic admins only: pay, pack payment references, private ratings, child-safety worries and
# the mentor view log must never reach a content-only admin (the same check the payment routes use).
@admin_router.get("", operation_id="getMentoringAdmin", summary="Mentors, invites and everything waiting for the team")
def admin_overview(repo: Repo, administrator: AcademicAdminLearnerDependency) -> dict:
    del administrator
    return _safe(repo.admin_overview)


@admin_router.get("/mentors/{mentor_id}", operation_id="getMentoringAdminMentor",
                  summary="One mentor, with private ratings and who they looked at")
def admin_mentor(mentor_id: UUID, repo: Repo, administrator: AcademicAdminLearnerDependency) -> dict:
    del administrator
    return _safe(lambda: repo.admin_mentor(mentor_id))


@admin_router.post("/invites", operation_id="inviteMentor", summary="Invite an alumnus by email")
def admin_invite(body: InviteBody, repo: Repo, administrator: AcademicAdminLearnerDependency,
                 _rate_limit: AdminWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.invite(administrator.learner_id, body))


@admin_router.delete("/invites/{invite_id}", operation_id="revokeMentorInvite", summary="Take back an invite")
def admin_revoke(invite_id: UUID, repo: Repo, administrator: AcademicAdminLearnerDependency,
                 _rate_limit: AdminWriteRateLimitDependency) -> dict:
    del administrator
    return _safe(lambda: repo.revoke_invite(invite_id))


@admin_router.post("/mentors/{mentor_id}", operation_id="actOnMentor",
                   summary="Team checks, make active, pause, resume, left, or set the room link")
def admin_action(mentor_id: UUID, body: MentorAction, repo: Repo, administrator: AcademicAdminLearnerDependency,
                 _rate_limit: AdminWriteRateLimitDependency) -> dict:
    del administrator
    return _safe(lambda: repo.mentor_action(mentor_id, body))


@admin_router.post("/profiles/{version_id}", operation_id="decideMentorProfile",
                   summary="Approve a profile edit, or send it back with a note")
def admin_profile(version_id: int, body: ProfileDecision, repo: Repo, administrator: AcademicAdminLearnerDependency,
                  _rate_limit: AdminWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.decide_profile(administrator.learner_id, version_id, body))


@admin_router.post("/packs", operation_id="addMentoringPack", summary="Add a pack to a child after the family pays")
def admin_pack(body: PackBody, repo: Repo, administrator: AcademicAdminLearnerDependency,
               _rate_limit: AdminWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.add_pack(administrator.learner_id, body))


@admin_router.post("/sessions/{session_id}", operation_id="changeMentoringSession",
                   summary="Cancel or move a booked session for the family or mentor")
def admin_session(session_id: UUID, body: TeamSessionChange, repo: Repo, administrator: AcademicAdminLearnerDependency,
                  _rate_limit: AdminWriteRateLimitDependency) -> dict:
    del administrator
    return _safe(lambda: repo.team_change(session_id, body))


@admin_router.post("/live-hours", operation_id="createLiveHour", summary="Schedule a live hour and pick a host")
def admin_live_hour(body: LiveHourBody, repo: Repo, administrator: AcademicAdminLearnerDependency,
                    _rate_limit: AdminWriteRateLimitDependency) -> dict:
    return _safe(lambda: repo.create_live_hour(administrator.learner_id, body))


@admin_router.post("/concerns/{concern_id}/close", operation_id="closeMentorConcern", summary="Close a worry")
def admin_concern(concern_id: UUID, body: ConcernClose, repo: Repo, administrator: AcademicAdminLearnerDependency,
                  _rate_limit: AdminWriteRateLimitDependency) -> dict:
    del administrator
    return _safe(lambda: repo.close_concern(concern_id, body))


@admin_router.post("/reviews/{review_id}", operation_id="decideMentorReview", summary="Approve or hide a review")
def admin_review(review_id: UUID, body: ReviewDecision, repo: Repo, administrator: AcademicAdminLearnerDependency,
                 _rate_limit: AdminWriteRateLimitDependency) -> dict:
    del administrator
    return _safe(lambda: repo.decide_review(review_id, body))


@admin_router.post("/mentors/{mentor_id}/pay/{month}", operation_id="markMentorPay",
                   summary="Mark a month checked or paid")
def admin_pay(mentor_id: UUID, month: date, body: PayMark, repo: Repo, administrator: AcademicAdminLearnerDependency,
              _rate_limit: AdminWriteRateLimitDependency) -> dict:
    del administrator
    return _safe(lambda: repo.mark_pay(mentor_id, month, body))
