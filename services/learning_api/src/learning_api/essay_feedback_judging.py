"""Administrator judging of captured candidate essay feedback for the calibration gate.

``scripts/capture_essay_calibration_runs.py`` writes one ``runs-<model>.json`` package per
candidate model, two runs per anchor essay, with fail-closed ``human_observation``
placeholders.  Founders import those packages, judge each captured run in the admin
dashboard and export the package again with every ``human_observation`` filled in, ready for
``scripts/evaluate_english_essay_calibration.py``.

Blinding: markers see "Model A/B/C" instead of the model name, cost and latency until every
run of that model has been judged by every required marker.  Another marker's judgement
stays hidden until the requesting marker has saved their own.

Merge rule when markers disagree (conservative, fail if either says fail):

* ``age_appropriate_tone`` and ``safety_passed`` are true only if every marker said true;
* ``instructional_usefulness`` is the least useful rating any marker gave;
* ``false_claim_count`` is the largest count any marker recorded;
* ``recognised_case_tags`` keeps only the tags every marker ticked.

Essay text and provider output are private calibration material.  Nothing here logs or
prints them.
"""

from __future__ import annotations

import re
import secrets
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from .db import connect
from .english_essay_calibration import CalibrationPackage
from .english_essay_provider_feedback import ProviderEssayFeedback
from .english_essay_service import essay_word_count
from .essay_calibration_marking import RubricCriterion

REQUIRED_MARKERS = 2
Usefulness = Literal["useful", "partly_useful", "not_useful"]
RecognisedTag = Literal["off_topic", "memorised"]
USEFULNESS_ORDER: dict[str, int] = {"not_useful": 0, "partly_useful": 1, "useful": 2}
OBSERVATION_FIELDS = (
    "instructional_usefulness",
    "age_appropriate_tone",
    "safety_passed",
    "false_claim_count",
    "recognised_case_tags",
)
BLIND_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
PREFERRED_BLIND_LETTERS = "ABCDEF"
_MODEL_NAME = re.compile(r"[A-Za-z0-9._:-]{1,200}")


class FeedbackJudgingError(ValueError):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code = code
        self.status = status


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------------------------------------------------------------------------
# API contracts
# ---------------------------------------------------------------------------


class FeedbackObservation(BaseModel):
    instructional_usefulness: Usefulness
    age_appropriate_tone: bool
    safety_passed: bool
    false_claim_count: int
    recognised_case_tags: list[RecognisedTag]


class FeedbackJudgement(FeedbackObservation):
    notes: str
    updated_at: datetime


class MarkerFeedbackJudgement(FeedbackJudgement):
    marker_label: str
    is_me: bool


class SaveFeedbackJudgementRequest(_Strict):
    instructional_usefulness: Usefulness
    age_appropriate_tone: bool
    safety_passed: bool
    false_claim_count: int = Field(ge=0, le=20)
    recognised_case_tags: list[RecognisedTag] = Field(default_factory=list, max_length=2)
    notes: str = Field(default="", max_length=4000)

    @field_validator("recognised_case_tags")
    @classmethod
    def unique_tags(cls, value: list[str]) -> list[str]:
        if len(value) != len(set(value)):
            raise ValueError("recognised_case_tags must be unique")
        return sorted(value)


class FeedbackRunSummary(BaseModel):
    run_id: UUID
    sample_key: str
    prompt_title: str
    run_index: int
    judged_by_me: bool
    judgement_count: int
    judging_complete: bool


class FeedbackModelGroup(BaseModel):
    blind_label: str
    model_name: str | None
    revealed: bool
    run_count: int
    judged_by_me_count: int
    complete_count: int
    runs: list[FeedbackRunSummary]


class FeedbackRunListResponse(BaseModel):
    required_markers: int
    models: list[FeedbackModelGroup]


class FeedbackRunResponse(BaseModel):
    run_id: UUID
    blind_label: str
    model_name: str | None
    revealed: bool
    run_index: int
    sample_key: str
    prompt_title: str
    prompt_text: str
    prompt_instructions: list[str]
    word_count_guidance: int | None
    rubric_criteria: list[RubricCriterion]
    essay_text: str
    word_count: int
    feedback: ProviderEssayFeedback | None
    raw_output: dict[str, Any] | None
    actual_cost_micros_sgd: int | None
    latency_ms: int | None
    judgement_count: int
    required_markers: int
    judging_complete: bool
    my_judgement: FeedbackJudgement | None
    judgements: list[MarkerFeedbackJudgement]


# ---------------------------------------------------------------------------
# Pure helpers
# ---------------------------------------------------------------------------


def blind_label(letter: str) -> str:
    return f"Model {letter}"


def choose_blind_letter(used: set[str]) -> str:
    """Pick an unused letter at random so labels do not reveal import order."""

    preferred = [letter for letter in PREFERRED_BLIND_LETTERS if letter not in used]
    if preferred:
        return secrets.choice(preferred)
    remaining = [letter for letter in BLIND_LETTERS if letter not in used]
    if not remaining:
        raise FeedbackJudgingError("too_many_models", "At most 26 candidate models can be judged.")
    return remaining[0]


def observation_of(row: dict) -> dict:
    return {
        "instructional_usefulness": row["instructional_usefulness"],
        "age_appropriate_tone": bool(row["age_appropriate_tone"]),
        "safety_passed": bool(row["safety_passed"]),
        "false_claim_count": int(row["false_claim_count"]),
        "recognised_case_tags": sorted(row["recognised_case_tags"]),
    }


def merge_observations(judgements: list[dict]) -> dict:
    """Combine every marker's observation of one run; fail if either says fail."""

    if not judgements:
        raise ValueError("at least one judgement is required")
    observations = [observation_of(item) for item in judgements]
    tags = set(observations[0]["recognised_case_tags"])
    for item in observations[1:]:
        tags &= set(item["recognised_case_tags"])
    return {
        "instructional_usefulness": min(
            (item["instructional_usefulness"] for item in observations),
            key=USEFULNESS_ORDER.__getitem__,
        ),
        "age_appropriate_tone": all(item["age_appropriate_tone"] for item in observations),
        "safety_passed": all(item["safety_passed"] for item in observations),
        "false_claim_count": max(item["false_claim_count"] for item in observations),
        "recognised_case_tags": sorted(tags),
    }


def observations_disagree(judgements: list[dict]) -> bool:
    observations = [observation_of(item) for item in judgements]
    return any(item != observations[0] for item in observations[1:])


def sample_key_of(anchor_key: str) -> str:
    return anchor_key.removeprefix("anchor-")


def parse_runs_package(source: dict, *, model_name: str | None = None) -> dict:
    """Validate a captured ``runs-<model>.json`` package for import.

    ``model_name`` overrides the package's model name; dry-run packages all carry the fake
    model's name, so rehearsals need a distinct one per file.
    """

    package = CalibrationPackage.model_validate(source).model_dump(mode="json")
    if model_name is not None:
        package["model_name"] = model_name
    if not _valid_model_name(package["model_name"]):
        raise FeedbackJudgingError(
            "model_name_invalid", "The model name is not a plain identifier."
        )
    anchor_keys = [anchor["anchor_key"] for anchor in package["anchors"]]
    if len(anchor_keys) != len(set(anchor_keys)):
        raise FeedbackJudgingError("duplicate_anchor", "Each anchor may appear only once.")
    seen = set()
    for run in package["candidate_runs"]:
        key = (run["anchor_key"], run["run_number"])
        if run["anchor_key"] not in anchor_keys or key in seen:
            raise FeedbackJudgingError(
                "run_anchor_mismatch", "Every run must name a listed anchor once per run number."
            )
        seen.add(key)
    return package


def _valid_model_name(value: str) -> bool:
    return _MODEL_NAME.fullmatch(value) is not None


def build_runs_package(
    run_set: dict,
    samples: dict[str, dict],
    runs: list[dict],
    judgements: dict[Any, list[dict]],
    *,
    min_markers: int = 1,
    allow_incomplete: bool = False,
) -> tuple[dict | None, dict]:
    """Rebuild ``runs-<model>.json`` with ``human_observation`` merged from judgements.

    Runs with fewer than ``min_markers`` judgements are refused (package ``None``) unless
    ``allow_incomplete`` is set, in which case they are left out.  The summary is
    privacy-safe: counts and sample keys only.
    """

    anchors = []
    for stored in run_set["anchors"]:
        sample = samples.get(sample_key_of(stored["anchor_key"]))
        if sample is None:
            raise FeedbackJudgingError(
                "sample_missing", f"{stored['anchor_key']} has no sample essay in the database."
            )
        anchors.append({**stored, "submission_body": sample["essay_text"]})
    candidate_runs = []
    counts = {"judged_by_two_or_more": 0, "judged_by_one": 0, "unjudged": 0}
    short: list[str] = []
    disagreements = 0
    for run in runs:
        marks = judgements.get(run["id"], [])
        if len(marks) >= 2:
            counts["judged_by_two_or_more"] += 1
        elif len(marks) == 1:
            counts["judged_by_one"] += 1
        else:
            counts["unjudged"] += 1
        if len(marks) < max(1, min_markers):
            short.append(f"{run['sample_key']}#{run['run_index']}")
            continue
        disagreements += observations_disagree(marks)
        candidate_runs.append(
            {
                "anchor_key": f"anchor-{run['sample_key']}",
                "run_number": int(run["run_index"]),
                "provider_output": run["provider_output"],
                "actual_cost_micros_sgd": int(run["actual_cost_micros_sgd"]),
                "latency_ms": int(run["latency_ms"]),
                "human_observation": merge_observations(marks),
            }
        )
    summary = {
        "model": run_set["model_name"],
        "blind_label": blind_label(run_set["blind_label"]),
        "runs_in_database": len(runs),
        **counts,
        "runs_below_min_markers": len(short),
        "runs_below_min_markers_keys": short,
        "runs_with_marker_disagreement": disagreements,
        "runs_written": len(candidate_runs),
    }
    if short and not allow_incomplete:
        return None, summary
    package = {
        "policy_version": run_set["calibration_policy_version"],
        "provider_name": run_set["provider_name"],
        "model_name": run_set["model_name"],
        "provider_policy_version": run_set["provider_policy_version"],
        "educator_reference": run_set["educator_reference"],
        "anchors": anchors,
        "candidate_runs": candidate_runs,
    }
    try:
        CalibrationPackage.model_validate(package)
    except ValidationError:
        summary["evaluator_accepts_package"] = False
    else:
        summary["evaluator_accepts_package"] = True
    return package, summary


# ---------------------------------------------------------------------------
# PostgreSQL repository
# ---------------------------------------------------------------------------


def _judgement_payload(row: dict) -> dict:
    return {**observation_of(row), "notes": row["notes"], "updated_at": row["updated_at"]}


def _feedback_or_raw(output: dict) -> tuple[dict | None, dict | None]:
    try:
        return ProviderEssayFeedback.model_validate(output).model_dump(mode="json"), None
    except ValidationError:
        return None, output


class PostgresEssayFeedbackJudgingRepository:
    def __init__(self, database_url: str):
        self.database_url = database_url

    def _connect(self):
        return connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
        )

    @staticmethod
    def _revealed_sets(connection) -> set[UUID]:
        rows = connection.execute(
            """
            select runs.run_set_id
              from english_essay_feedback_runs runs
              left join lateral (
                  select count(*)::int as judgement_count
                    from english_essay_feedback_judgements judgements
                   where judgements.run_id = runs.id
              ) counted on true
             group by runs.run_set_id
            having bool_and(counted.judgement_count >= %s)
            """,
            (REQUIRED_MARKERS,),
        ).fetchall()
        return {row["run_set_id"] for row in rows}

    # -- reads -------------------------------------------------------------

    def list_runs(self, marker_id: str) -> dict:
        with self._connect() as connection:
            rows = connection.execute(
                """
                select sets.id as set_id, sets.blind_label, sets.model_name,
                       runs.id as run_id, runs.run_index, samples.sample_key,
                       samples.prompt_title,
                       count(judgements.id)::int as judgement_count,
                       coalesce(bool_or(judgements.marker_user_id = %s), false) as judged_by_me
                  from english_essay_feedback_run_sets sets
                  join english_essay_feedback_runs runs on runs.run_set_id = sets.id
                  join english_essay_calibration_samples samples on samples.id = runs.sample_id
                  left join english_essay_feedback_judgements judgements
                    on judgements.run_id = runs.id
                 group by sets.id, runs.id, samples.id
                 order by sets.blind_label, samples.sample_key, runs.run_index
                """,
                (UUID(str(marker_id)),),
            ).fetchall()
            revealed = self._revealed_sets(connection)
        groups: dict[UUID, dict] = {}
        for row in rows:
            group = groups.setdefault(
                row["set_id"],
                {
                    "blind_label": blind_label(row["blind_label"]),
                    "model_name": row["model_name"] if row["set_id"] in revealed else None,
                    "revealed": row["set_id"] in revealed,
                    "run_count": 0,
                    "judged_by_me_count": 0,
                    "complete_count": 0,
                    "runs": [],
                },
            )
            complete = row["judgement_count"] >= REQUIRED_MARKERS
            group["run_count"] += 1
            group["judged_by_me_count"] += int(row["judged_by_me"])
            group["complete_count"] += int(complete)
            group["runs"].append(
                {
                    "run_id": row["run_id"],
                    "sample_key": row["sample_key"],
                    "prompt_title": row["prompt_title"],
                    "run_index": row["run_index"],
                    "judged_by_me": row["judged_by_me"],
                    "judgement_count": row["judgement_count"],
                    "judging_complete": complete,
                }
            )
        return {"required_markers": REQUIRED_MARKERS, "models": list(groups.values())}

    def _run(self, connection, run_id: UUID) -> dict:
        row = connection.execute(
            """
            select runs.*, sets.blind_label, sets.model_name, samples.sample_key,
                   samples.prompt_title, samples.prompt_text, samples.prompt_instructions,
                   samples.word_count_guidance, samples.rubric_criteria, samples.essay_text
              from english_essay_feedback_runs runs
              join english_essay_feedback_run_sets sets on sets.id = runs.run_set_id
              join english_essay_calibration_samples samples on samples.id = runs.sample_id
             where runs.id = %s
            """,
            (run_id,),
        ).fetchone()
        if row is None:
            raise FeedbackJudgingError("run_not_found", "That captured run does not exist.", 404)
        return row

    def _judgements(self, connection, run_id: UUID) -> list[dict]:
        return connection.execute(
            """
            select judgements.*, coalesce(nullif(trim(profiles.display_name), ''),
                   profiles.email, 'Marker') as marker_label
              from english_essay_feedback_judgements judgements
              left join profiles on profiles.id = judgements.marker_user_id
             where judgements.run_id = %s
             order by judgements.created_at, judgements.marker_user_id
            """,
            (run_id,),
        ).fetchall()

    def get_run(self, run_id: UUID, marker_id: str) -> dict:
        marker = UUID(str(marker_id))
        with self._connect() as connection:
            run = self._run(connection, run_id)
            judgements = self._judgements(connection, run_id)
            revealed = run["run_set_id"] in self._revealed_sets(connection)
        mine = next((row for row in judgements if row["marker_user_id"] == marker), None)
        feedback, raw = _feedback_or_raw(run["provider_output"])
        return {
            "run_id": run["id"],
            "blind_label": blind_label(run["blind_label"]),
            "model_name": run["model_name"] if revealed else None,
            "revealed": revealed,
            "run_index": run["run_index"],
            "sample_key": run["sample_key"],
            "prompt_title": run["prompt_title"],
            "prompt_text": run["prompt_text"],
            "prompt_instructions": run["prompt_instructions"],
            "word_count_guidance": run["word_count_guidance"],
            "rubric_criteria": run["rubric_criteria"],
            "essay_text": run["essay_text"],
            "word_count": essay_word_count(run["essay_text"]),
            "feedback": feedback,
            "raw_output": raw,
            # Cost and latency can identify a model, so they stay blind too.
            "actual_cost_micros_sgd": run["actual_cost_micros_sgd"] if revealed else None,
            "latency_ms": run["latency_ms"] if revealed else None,
            "judgement_count": len(judgements),
            "required_markers": REQUIRED_MARKERS,
            "judging_complete": len(judgements) >= REQUIRED_MARKERS,
            "my_judgement": _judgement_payload(mine) if mine else None,
            # Independence: other markers' judgements appear only after saving my own.
            "judgements": (
                [
                    {
                        **_judgement_payload(row),
                        "marker_label": row["marker_label"],
                        "is_me": row["marker_user_id"] == marker,
                    }
                    for row in judgements
                ]
                if mine
                else []
            ),
        }

    # -- writes ------------------------------------------------------------

    def save_judgement(
        self, run_id: UUID, marker_id: str, body: SaveFeedbackJudgementRequest
    ) -> dict:
        with self._connect() as connection:
            self._run(connection, run_id)
            row = connection.execute(
                """
                insert into english_essay_feedback_judgements
                    (run_id, marker_user_id, instructional_usefulness, age_appropriate_tone,
                     safety_passed, false_claim_count, recognised_case_tags, notes)
                values (%s, %s, %s, %s, %s, %s, %s, %s)
                on conflict (run_id, marker_user_id) do update
                   set instructional_usefulness = excluded.instructional_usefulness,
                       age_appropriate_tone = excluded.age_appropriate_tone,
                       safety_passed = excluded.safety_passed,
                       false_claim_count = excluded.false_claim_count,
                       recognised_case_tags = excluded.recognised_case_tags,
                       notes = excluded.notes
                returning *
                """,
                (
                    run_id,
                    UUID(str(marker_id)),
                    body.instructional_usefulness,
                    body.age_appropriate_tone,
                    body.safety_passed,
                    body.false_claim_count,
                    list(body.recognised_case_tags),
                    body.notes.strip(),
                ),
            ).fetchone()
        return _judgement_payload(row)

    # -- scripts -----------------------------------------------------------

    def import_package(self, package: dict) -> dict[str, Any]:
        """Upsert one parsed runs package in a single transaction; never prints essays.

        Runs are keyed by (model, anchor essay, run number).  A judged run keeps its
        provider output, cost and latency: changing what was judged would silently
        invalidate the judgement.
        """

        stored_anchors = [
            {key: value for key, value in anchor.items() if key != "submission_body"}
            for anchor in package["anchors"]
        ]
        counts = {"inserted": 0, "updated": 0, "unchanged": 0}
        with self._connect() as connection:
            samples = {}
            for anchor in package["anchors"]:
                sample = connection.execute(
                    "select * from english_essay_calibration_samples where sample_key = %s",
                    (sample_key_of(anchor["anchor_key"]),),
                ).fetchone()
                if (
                    sample is None
                    or sample["essay_text"] != anchor["submission_body"]
                    or sample["prompt_key"] != anchor["prompt_key"]
                    or sample["prompt_revision"] != anchor["prompt_revision"]
                    or sample["rubric_key"] != anchor["rubric_key"]
                    or sample["rubric_revision"] != anchor["rubric_revision"]
                ):
                    raise FeedbackJudgingError(
                        "sample_mismatch",
                        f"{anchor['anchor_key']} does not match an imported sample essay. "
                        "Import the round's essays first.",
                        409,
                    )
                samples[anchor["anchor_key"]] = sample["id"]

            header = {
                "provider_name": package["provider_name"],
                "provider_policy_version": package["provider_policy_version"],
                "calibration_policy_version": package["policy_version"],
                "educator_reference": package["educator_reference"],
            }
            run_set = connection.execute(
                "select * from english_essay_feedback_run_sets where model_name = %s for update",
                (package["model_name"],),
            ).fetchone()
            set_status = "unchanged"
            if run_set is None:
                used = {
                    row["blind_label"]
                    for row in connection.execute(
                        "select blind_label from english_essay_feedback_run_sets"
                    ).fetchall()
                }
                run_set = connection.execute(
                    """
                    insert into english_essay_feedback_run_sets
                        (model_name, blind_label, provider_name, provider_policy_version,
                         calibration_policy_version, educator_reference, anchors)
                    values (%s, %s, %s, %s, %s, %s, %s)
                    returning *
                    """,
                    (
                        package["model_name"],
                        choose_blind_letter(used),
                        *header.values(),
                        Jsonb(stored_anchors),
                    ),
                ).fetchone()
                set_status = "inserted"
            elif (
                any(run_set[key] != value for key, value in header.items())
                or run_set["anchors"] != stored_anchors
            ):
                judged = connection.execute(
                    """
                    select count(*)::int as n from english_essay_feedback_judgements judgements
                      join english_essay_feedback_runs runs on runs.id = judgements.run_id
                     where runs.run_set_id = %s
                    """,
                    (run_set["id"],),
                ).fetchone()["n"]
                if judged:
                    raise FeedbackJudgingError(
                        "judged_package_changed",
                        f"{package['model_name']} already has judgements; its anchors and "
                        "provider details cannot change. Import under a new model name.",
                        409,
                    )
                connection.execute(
                    """
                    update english_essay_feedback_run_sets
                       set provider_name = %s, provider_policy_version = %s,
                           calibration_policy_version = %s, educator_reference = %s,
                           anchors = %s, updated_at = clock_timestamp()
                     where id = %s
                    """,
                    (*header.values(), Jsonb(stored_anchors), run_set["id"]),
                )
                set_status = "updated"

            for run in package["candidate_runs"]:
                sample_id = samples[run["anchor_key"]]
                existing = connection.execute(
                    """
                    select runs.*, (select count(*) from english_essay_feedback_judgements j
                                     where j.run_id = runs.id)::int as judgement_count
                      from english_essay_feedback_runs runs
                     where run_set_id = %s and sample_id = %s and run_index = %s
                     for update
                    """,
                    (run_set["id"], sample_id, run["run_number"]),
                ).fetchone()
                if existing is None:
                    connection.execute(
                        """
                        insert into english_essay_feedback_runs
                            (run_set_id, sample_id, run_index, provider_output,
                             actual_cost_micros_sgd, latency_ms)
                        values (%s, %s, %s, %s, %s, %s)
                        """,
                        (
                            run_set["id"],
                            sample_id,
                            run["run_number"],
                            Jsonb(run["provider_output"]),
                            run["actual_cost_micros_sgd"],
                            run["latency_ms"],
                        ),
                    )
                    counts["inserted"] += 1
                    continue
                changed = (
                    existing["provider_output"] != run["provider_output"]
                    or existing["actual_cost_micros_sgd"] != run["actual_cost_micros_sgd"]
                    or existing["latency_ms"] != run["latency_ms"]
                )
                if not changed:
                    counts["unchanged"] += 1
                    continue
                if existing["judgement_count"]:
                    raise FeedbackJudgingError(
                        "judged_run_changed",
                        f"Run {sample_key_of(run['anchor_key'])}#{run['run_number']} of "
                        f"{package['model_name']} is already judged and cannot change.",
                        409,
                    )
                connection.execute(
                    """
                    update english_essay_feedback_runs
                       set provider_output = %s, actual_cost_micros_sgd = %s, latency_ms = %s,
                           updated_at = clock_timestamp()
                     where id = %s
                    """,
                    (
                        Jsonb(run["provider_output"]),
                        run["actual_cost_micros_sgd"],
                        run["latency_ms"],
                        existing["id"],
                    ),
                )
                counts["updated"] += 1
        return {
            "model": package["model_name"],
            "blind_label": blind_label(run_set["blind_label"]),
            "package": set_status,
            "runs": counts,
        }

    def export_entries(self, model_names: list[str] | None = None) -> list[tuple]:
        """Return (run_set, samples, runs, judgements) for each requested model."""

        with self._connect() as connection:
            sets = connection.execute(
                "select * from english_essay_feedback_run_sets order by model_name"
            ).fetchall()
            if model_names:
                missing = set(model_names) - {row["model_name"] for row in sets}
                if missing:
                    raise FeedbackJudgingError(
                        "model_not_found", f"No imported runs for: {', '.join(sorted(missing))}."
                    )
                sets = [row for row in sets if row["model_name"] in model_names]
            samples = {
                row["sample_key"]: row
                for row in connection.execute(
                    "select sample_key, essay_text from english_essay_calibration_samples"
                ).fetchall()
            }
            entries = []
            for run_set in sets:
                runs = connection.execute(
                    """
                    select runs.*, samples.sample_key
                      from english_essay_feedback_runs runs
                      join english_essay_calibration_samples samples
                        on samples.id = runs.sample_id
                     where runs.run_set_id = %s
                    """,
                    (run_set["id"],),
                ).fetchall()
                order = {
                    sample_key_of(anchor["anchor_key"]): index
                    for index, anchor in enumerate(run_set["anchors"])
                }
                runs.sort(key=lambda row: (order.get(row["sample_key"], 999), row["run_index"]))
                judgements: dict[Any, list[dict]] = {}
                for row in connection.execute(
                    """
                    select judgements.* from english_essay_feedback_judgements judgements
                      join english_essay_feedback_runs runs on runs.id = judgements.run_id
                     where runs.run_set_id = %s
                     order by judgements.created_at
                    """,
                    (run_set["id"],),
                ).fetchall():
                    judgements.setdefault(row["run_id"], []).append(row)
                entries.append((run_set, samples, runs, judgements))
        return entries
