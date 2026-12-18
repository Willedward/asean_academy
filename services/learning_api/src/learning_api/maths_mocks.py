"""Owned, immutable maths mock snapshots; all timing and marking stays on the server."""

from base64 import b64decode, b64encode
from contextlib import contextmanager
from datetime import timedelta
from hashlib import sha256
from uuid import uuid4

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from question_bank.checking import check_answer
from question_bank.maths_mocks import load_forms, resolve_form
from question_bank.models import Question
from question_bank.practice import public_question

from .db import connect


class MockError(RuntimeError):
    def __init__(self, message, status=409):
        super().__init__(message)
        self.status = status


def load_papers(catalogue):
    """Every paper with its published questions; a paper that is not published has none.

    Where draft content is allowed (the staff review site; production refuses it), draft papers
    are served so reviewers can sit them before approval.
    """
    published = not catalogue.allow_drafts
    return [
        (form, resolve_form(form, catalogue, published=published))
        for form in load_forms(catalogue.repository_root)
    ]


def load_paper(catalogue, paper_key):
    for form, questions in load_papers(catalogue):
        if form.stable_key == paper_key:
            return form, questions
    raise MockError("This maths mock was not found.", 404)


def snapshot(form, questions, catalogue):
    assets, public = {}, []
    for question in questions:
        item = public_question(question)
        # Do not expose source identities, topics, difficulty or hint/solution-only diagrams.
        item = {key: item[key] for key in ("stem", "parts", "total_marks")}
        blocks = [*item["stem"], *(b for p in item["parts"] for b in p["prompt"])]
        visible = {b["asset_key"] for b in blocks if b["type"] == "asset_ref"}
        item["assets"] = []
        for key in visible:
            path, asset = catalogue.content_asset("question", question.stable_key, key)
            data = path.read_bytes()
            digest = sha256(data).hexdigest()
            if digest != asset.sha256:
                raise ValueError("Mock diagram differs from its reviewed hash")
            assets[digest] = {"data": b64encode(data).decode(), "format": asset.format}
            item["assets"].append(
                {
                    "asset_key": digest,
                    "alt_text": asset.alt_text,
                    "width": asset.width,
                    "height": asset.height,
                }
            )
            for block in blocks:
                if block.get("asset_key") == key:
                    block["asset_key"] = digest
        public.append(item)
    return {
        "form": form.model_dump(mode="json"),
        "questions": [q.model_dump(mode="json") for q in questions],
        "public": public,
        "assets": assets,
    }


class MathsMockRepository:
    def __init__(self, database_url, catalogue):
        self.database_url, self.catalogue = database_url, catalogue

    @contextmanager
    def connect(self):
        with connect(
            self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row
        ) as connection:
            yield connection

    @staticmethod
    def now(connection):
        return connection.execute("select clock_timestamp() as now").fetchone()["now"]

    def enrolled(self, connection, learner):
        # The staff review site serves draft course versions; production refuses draft content.
        statuses = ["published", "draft"] if self.catalogue.allow_drafts else ["published"]
        count = connection.execute(
            """select count(distinct c.course_key) as n
            from course_enrolments e join courses c on c.id=e.course_id
            join course_versions v on v.id=e.course_version_id
            where e.student_id=%s and e.status='active' and v.status = any(%s)
              and c.course_key in ('g3-sec1-math','g3-sec2-math')""",
            (learner, statuses),
        ).fetchone()["n"]
        return count == 2

    def owned(self, connection, learner, session):
        if not self.enrolled(connection, learner):
            raise MockError("Both maths years must be active to open this mock.", 403)
        row = connection.execute(
            "select * from maths_mock_sessions where id=%s and student_id=%s for update",
            (session, learner),
        ).fetchone()
        if row is None:
            raise MockError("The maths mock was not found.", 404)
        return row

    def finish(self, connection, row, *, submit=False):
        now = self.now(connection)
        if row["status"] != "in_progress" or (not submit and now < row["deadline_at"]):
            return row
        marks, available = 0, 0
        for position, raw in enumerate(row["snapshot"]["questions"], 1):
            question = Question.model_validate(raw)
            saved = row["answers"].get(str(position), {}).get("answers", {})
            for part in question.parts:
                answer = saved.get(str(part.position), "").strip()
                available += part.marks
                if answer and check_answer(part.response, answer)["correct"]:
                    marks += part.marks
        result = {
            "marks_awarded": marks,
            "marks_available": available,
            "expired": now >= row["deadline_at"],
        }
        return connection.execute(
            """update maths_mock_sessions set status='submitted',
            submitted_at=%s,result=%s where id=%s returning *""",
            (now, Jsonb(result), row["id"]),
        ).fetchone()

    def public(self, connection, row):
        running = row["status"] == "in_progress"
        form = row["snapshot"]["form"]
        return {
            "session_id": str(row["id"]),
            "paper_key": row["paper_key"],
            "title": form["title"],
            "instructions": form["instructions"],
            "status": row["status"],
            "deadline_at": row["deadline_at"],
            "server_time": self.now(connection),
            "response_revision": row["response_revision"],
            "items": row["snapshot"]["public"] if running else [],
            "answers": row["answers"] if running else {},
            "result": row["result"],
        }

    def availability(self, learner):
        with self.connect() as connection:
            if not self.enrolled(connection, learner):
                return {"available": False, "papers": []}
            rows = connection.execute(
                """select * from maths_mock_sessions where student_id=%s
                order by started_at desc limit 200 for update""",
                (learner,),
            ).fetchall()
            rows = [self.finish(connection, row) for row in rows]
            papers = []
            for form, questions in load_papers(self.catalogue):
                own = [r for r in rows if r["paper_key"] == form.stable_key]
                open_id = next((str(r["id"]) for r in own if r["status"] == "in_progress"), None)
                if not questions and not own:
                    continue
                papers.append(
                    {
                        "paper_key": form.stable_key,
                        "title": form.title,
                        "available": bool(questions),
                        "question_count": len(questions),
                        "marks": sum(q.total_marks for q in questions),
                        "duration_seconds": form.duration_seconds,
                        "open_session_id": open_id,
                        # Marks only: no topics, questions or answers leave the paper.
                        "history": [
                            {
                                "session_id": str(r["id"]),
                                "started_at": r["started_at"],
                                "result": r["result"],
                            }
                            for r in own
                            if r["result"]
                        ],
                    }
                )
            return {
                "available": any(p["available"] or p["open_session_id"] for p in papers),
                "papers": papers,
            }

    def start(self, learner, key, paper_key):
        with self.connect() as connection:
            connection.execute(
                "select pg_advisory_xact_lock(hashtextextended(%s, 73))", (str(learner),)
            )
            if not self.enrolled(connection, learner):
                raise MockError("Both maths years must be active to start this mock.", 403)
            old = connection.execute(
                """select session_id from maths_mock_start_keys
                where student_id=%s and request_key=%s""",
                (learner, key),
            ).fetchone()
            if old:
                row = self.finish(connection, self.owned(connection, learner, old["session_id"]))
                if row["paper_key"] != paper_key:
                    raise MockError("This request was already used for another paper.", 409)
                return self.public(connection, row)
            row = connection.execute(
                """select * from maths_mock_sessions
                where student_id=%s and paper_key=%s and status='in_progress' for update""",
                (learner, paper_key),
            ).fetchone()
            if row:
                # An expired open paper is returned as a result, not silently replaced by a new attempt.
                row = self.finish(connection, row)
            else:
                form, questions = load_paper(self.catalogue, paper_key)
                if not questions:
                    raise MockError("This maths mock is not published yet.", 404)
                paper = snapshot(form, questions, self.catalogue)
                now = self.now(connection)
                row = connection.execute(
                    """insert into maths_mock_sessions
                    (id,student_id,paper_key,snapshot,started_at,deadline_at)
                    values(%s,%s,%s,%s,%s,%s) returning *""",
                    (
                        uuid4(),
                        learner,
                        paper_key,
                        Jsonb(paper),
                        now,
                        now + timedelta(seconds=form.duration_seconds),
                    ),
                ).fetchone()
            connection.execute(
                """insert into maths_mock_start_keys(student_id,request_key,session_id)
                values(%s,%s,%s)""",
                (learner, key, row["id"]),
            )
            return self.public(connection, row)

    def session(self, learner, session, *, submit=False):
        with self.connect() as connection:
            row = self.finish(connection, self.owned(connection, learner, session), submit=submit)
            return self.public(connection, row)

    def save(self, learner, session, position, answers, flagged, revision):
        with self.connect() as connection:
            row = self.finish(connection, self.owned(connection, learner, session))
            if row["status"] != "in_progress":
                return self.public(connection, row)
            if not 1 <= position <= len(row["snapshot"]["questions"]):
                raise MockError("Unknown question position.", 422)
            parts = row["snapshot"]["questions"][position - 1]["parts"]
            if set(answers) - {str(part["position"]) for part in parts}:
                raise MockError("Unknown answer part.", 422)
            value = {"answers": answers, "flagged": flagged}
            if row["response_revision"] != revision:
                # Retry of an already saved response is safe; another tab's changes are not overwritten.
                if row["answers"].get(str(position)) == value:
                    return self.public(connection, row)
                raise MockError("This paper changed in another tab. Reload before saving.")
            saved = {**row["answers"], str(position): value}
            row = connection.execute(
                """update maths_mock_sessions set answers=%s,
                response_revision=response_revision+1 where id=%s returning *""",
                (Jsonb(saved), row["id"]),
            ).fetchone()
            return self.public(connection, row)

    def asset(self, learner, session, key):
        with self.connect() as connection:
            row = self.finish(connection, self.owned(connection, learner, session))
            asset = row["snapshot"]["assets"].get(key) if row["status"] == "in_progress" else None
            if not asset:
                raise MockError("The diagram was not found.", 404)
            return b64decode(asset["data"]), {
                "svg": "image/svg+xml",
                "png": "image/png",
                "webp": "image/webp",
            }[asset["format"]]
