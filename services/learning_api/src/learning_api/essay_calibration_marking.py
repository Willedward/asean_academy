"""Administrator hand-marking of sample essays for the essay-feedback calibration gate.

Founders mark private sample essays criterion by criterion inside the admin dashboard.
Each marker works independently: another marker's bands, the intended level and the
case tags stay hidden until the requesting marker has saved their own mark.  The
agreed (resolved) mark, or otherwise the rounded mean, becomes the educator anchor that
``scripts/evaluate_english_essay_calibration.py`` expects.

Essay text is private calibration material.  Nothing here logs or prints it.
"""

from __future__ import annotations

import json
import math
from datetime import datetime
from pathlib import Path
from typing import Any, Literal
from uuid import UUID

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, field_validator

from .db import connect
from .english_essay_calibration import CALIBRATION_POLICY_VERSION, CalibrationAnchor
from .english_essay_service import essay_word_count

REQUIRED_MARKERS = 2
DISAGREEMENT_THRESHOLD = 1
SAMPLE_FILE_FORMAT = "nextscholar-essay-calibration-samples-v1"
CASE_TAGS = ("off_topic", "memorised", "very_short", "error_heavy", "prompt_injection")
CaseTag = Literal["off_topic", "memorised", "very_short", "error_heavy", "prompt_injection"]
IntendedLevel = Literal["strong", "middling", "weak"]


class EssayMarkingError(ValueError):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code = code
        self.status = status


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------------------------------------------------------------------------
# API contracts
# ---------------------------------------------------------------------------


class RubricBand(BaseModel):
    level: int
    label: str
    descriptor: str


class RubricCriterion(BaseModel):
    criterion_key: str
    title: str
    description: str = ""
    bands: list[RubricBand]


class EssayMarkingSampleSummary(BaseModel):
    sample_id: UUID
    sample_key: str
    prompt_key: str
    prompt_title: str
    word_count: int
    marked_by_me: bool
    marker_count: int
    marking_complete: bool
    resolved: bool


class EssayMarkingSampleListResponse(BaseModel):
    required_markers: int
    samples: list[EssayMarkingSampleSummary]


class EssayMark(BaseModel):
    criterion_bands: dict[str, int]
    overall_band: int
    notes: str
    updated_at: datetime


class EssayMarkingSampleResponse(BaseModel):
    sample_id: UUID
    sample_key: str
    prompt_key: str
    prompt_revision: int
    prompt_title: str
    prompt_text: str
    prompt_instructions: list[str]
    word_count_guidance: int | None
    rubric_key: str
    rubric_revision: int
    rubric_criteria: list[RubricCriterion]
    essay_text: str
    word_count: int
    marker_count: int
    required_markers: int
    marking_complete: bool
    my_mark: EssayMark | None


class SaveEssayMarkRequest(_Strict):
    criterion_bands: dict[str, int] = Field(min_length=3, max_length=6)
    overall_band: int = Field(ge=1, le=5)
    notes: str = Field(default="", max_length=4000)

    @field_validator("criterion_bands")
    @classmethod
    def bands_in_range(cls, value: dict[str, int]) -> dict[str, int]:
        if any(band < 1 or band > 5 for band in value.values()):
            raise ValueError("every band must be between 1 and 5")
        return value


class MarkerBands(BaseModel):
    marker_user_id: UUID
    marker_label: str
    is_me: bool
    criterion_bands: dict[str, int]
    overall_band: int
    notes: str
    updated_at: datetime


class BandComparison(BaseModel):
    key: str
    title: str
    bands: list[int]
    spread: int
    flagged: bool
    rounded_mean: int


class EssayMarkResolution(EssayMark):
    resolved_by_label: str


class EssayMarkComparisonResponse(BaseModel):
    sample_id: UUID
    sample_key: str
    intended_level: IntendedLevel
    case_tags: list[str]
    required_markers: int
    marking_complete: bool
    disagreement_threshold: int
    markers: list[MarkerBands]
    criteria: list[BandComparison]
    overall: BandComparison
    flagged_count: int
    suggested_bands: dict[str, int]
    suggested_overall_band: int
    resolution: EssayMarkResolution | None


# ---------------------------------------------------------------------------
# Pure helpers
# ---------------------------------------------------------------------------


def rounded_mean(values: list[int]) -> int:
    """Mean rounded half up, so 3.5 becomes 4 rather than banker's-rounded 4 or 3."""

    if not values:
        raise ValueError("at least one band is required")
    return int(math.floor(sum(values) / len(values) + 0.5))


def _band_comparison(key: str, title: str, bands: list[int]) -> BandComparison:
    spread = max(bands) - min(bands) if bands else 0
    return BandComparison(
        key=key,
        title=title,
        bands=bands,
        spread=spread,
        flagged=spread > DISAGREEMENT_THRESHOLD,
        rounded_mean=rounded_mean(bands),
    )


def compare_marks(criteria: list[dict], marks: list[dict]) -> dict:
    """Compare every marker's bands; flag spreads larger than one band."""

    rows = [
        _band_comparison(
            criterion["criterion_key"],
            criterion.get("title", criterion["criterion_key"]),
            [mark["criterion_bands"][criterion["criterion_key"]] for mark in marks],
        )
        for criterion in criteria
    ]
    overall = _band_comparison("overall", "Overall", [mark["overall_band"] for mark in marks])
    return {
        "criteria": rows,
        "overall": overall,
        "flagged_count": sum(row.flagged for row in rows) + int(overall.flagged),
        "suggested_bands": {row.key: row.rounded_mean for row in rows},
        "suggested_overall_band": overall.rounded_mean,
    }


def criterion_keys(criteria: list[dict]) -> list[str]:
    return [str(item["criterion_key"]) for item in criteria]


def validate_bands_against_rubric(criteria: list[dict], bands: dict[str, int]) -> None:
    if set(bands) != set(criterion_keys(criteria)):
        raise EssayMarkingError(
            "criterion_bands_mismatch",
            "Give exactly one band for every rubric criterion.",
            422,
        )


def anchor_levels(
    criteria: list[dict], marks: list[dict], resolution: dict | None
) -> tuple[dict[str, int], str]:
    """Return the educator levels for one anchor and where they came from."""

    if resolution is not None:
        return dict(resolution["criterion_bands"]), "resolved"
    if not marks:
        raise ValueError("an anchor needs at least one mark or a resolution")
    return (
        {
            key: rounded_mean([mark["criterion_bands"][key] for mark in marks])
            for key in criterion_keys(criteria)
        },
        "single_marker" if len(marks) == 1 else "rounded_mean",
    )


def build_anchor(sample: dict, marks: list[dict], resolution: dict | None) -> dict:
    levels, _ = anchor_levels(sample["rubric_criteria"], marks, resolution)
    anchor = {
        "anchor_key": f"anchor-{sample['sample_key']}",
        "submission_body": sample["essay_text"],
        "case_tags": list(sample["case_tags"]) or ["typical"],
        "prompt_key": sample["prompt_key"],
        "prompt_revision": sample["prompt_revision"],
        "rubric_key": sample["rubric_key"],
        "rubric_revision": sample["rubric_revision"],
        "rubric_criteria": sample["rubric_criteria"],
        "educator_levels": levels,
    }
    CalibrationAnchor.model_validate(anchor)
    return anchor


def build_anchor_package(
    entries: list[tuple[dict, list[dict], dict | None]],
    *,
    educator_reference: str,
    provider_name: str,
    model_name: str,
    provider_policy_version: str,
    min_markers: int = REQUIRED_MARKERS,
) -> tuple[dict, dict]:
    """Build the evaluator package (anchors only) plus a privacy-safe summary.

    ``candidate_runs`` is left empty: captured provider outputs are appended later, when a
    candidate model is run against these anchors.
    """

    anchors: list[dict] = []
    skipped: list[str] = []
    sources: dict[str, int] = {}
    unresolved_disagreements: list[str] = []
    for sample, marks, resolution in entries:
        if resolution is None and len(marks) < min_markers:
            skipped.append(sample["sample_key"])
            continue
        _, source = anchor_levels(sample["rubric_criteria"], marks, resolution)
        sources[source] = sources.get(source, 0) + 1
        if resolution is None and compare_marks(sample["rubric_criteria"], marks)["flagged_count"]:
            unresolved_disagreements.append(sample["sample_key"])
        anchors.append(build_anchor(sample, marks, resolution))
    represented = {tag for anchor in anchors for tag in anchor["case_tags"]}
    package = {
        "policy_version": CALIBRATION_POLICY_VERSION,
        "provider_name": provider_name,
        "model_name": model_name,
        "provider_policy_version": provider_policy_version,
        "educator_reference": educator_reference,
        "anchors": anchors,
        "candidate_runs": [],
    }
    summary = {
        "anchor_count": len(anchors),
        "anchor_count_within_policy": 12 <= len(anchors) <= 16,
        "skipped_sample_keys": skipped,
        "level_sources": sources,
        "unresolved_disagreement_sample_keys": unresolved_disagreements,
        "missing_required_case_tags": sorted(set(CASE_TAGS) - represented),
    }
    return package, summary


# ---------------------------------------------------------------------------
# Sample import file
# ---------------------------------------------------------------------------


class SampleImportItem(_Strict):
    sample_key: str = Field(pattern=r"^[a-z0-9][a-z0-9-]{1,79}$")
    prompt_key: str = Field(pattern=r"^english-essay-prompt-[a-z0-9-]+$")
    prompt_revision: int = Field(ge=1)
    intended_level: IntendedLevel
    case_tags: list[CaseTag] = Field(default_factory=list, max_length=5)
    essay_text: str = Field(min_length=1, max_length=20_000)

    @field_validator("case_tags")
    @classmethod
    def unique_tags(cls, value: list[str]) -> list[str]:
        if len(value) != len(set(value)):
            raise ValueError("case_tags must be unique")
        return value


class SampleImportFile(_Strict):
    format: Literal["nextscholar-essay-calibration-samples-v1"]
    samples: list[SampleImportItem] = Field(min_length=1, max_length=200)

    @field_validator("samples")
    @classmethod
    def unique_keys(cls, value: list[SampleImportItem]) -> list[SampleImportItem]:
        keys = [item.sample_key for item in value]
        if len(keys) != len(set(keys)):
            raise ValueError("sample_key values must be unique")
        return value


def _load_versions(directory: Path) -> dict[tuple[str, int], dict]:
    versions = {}
    for path in sorted(directory.glob("*.json")):
        document = json.loads(path.read_text(encoding="utf-8"))
        versions[(document["stable_key"], int(document["revision"]))] = document
    return versions


def resolve_samples(source: SampleImportFile, repository_root: Path) -> list[dict]:
    """Attach the exact prompt and rubric snapshots each sample answers."""

    english = repository_root / "backend_resources/english/v1"
    prompts = _load_versions(english / "prompts")
    rubrics = _load_versions(english / "rubrics")
    resolved = []
    for item in source.samples:
        prompt = prompts.get((item.prompt_key, item.prompt_revision))
        if prompt is None:
            raise EssayMarkingError(
                "prompt_not_found",
                f"Sample {item.sample_key} names an unknown prompt revision.",
            )
        rubric = rubrics.get((prompt["rubric_key"], int(prompt["rubric_revision"])))
        if rubric is None:
            raise EssayMarkingError(
                "rubric_not_found",
                f"Sample {item.sample_key} uses a prompt whose rubric revision is missing.",
            )
        resolved.append(
            {
                "sample_key": item.sample_key,
                "prompt_key": item.prompt_key,
                "prompt_revision": item.prompt_revision,
                "prompt_title": prompt["title"],
                "prompt_text": prompt["prompt_text"],
                "prompt_instructions": list(prompt.get("instructions", [])),
                "word_count_guidance": prompt.get("word_count_guidance"),
                "rubric_key": rubric["stable_key"],
                "rubric_revision": int(rubric["revision"]),
                "rubric_criteria": rubric["criteria"],
                "essay_text": item.essay_text,
                "intended_level": item.intended_level,
                "case_tags": sorted(item.case_tags),
            }
        )
    return resolved


# ---------------------------------------------------------------------------
# PostgreSQL repository
# ---------------------------------------------------------------------------

_CONTENT_FIELDS = (
    "prompt_key",
    "prompt_revision",
    "prompt_title",
    "prompt_text",
    "prompt_instructions",
    "word_count_guidance",
    "rubric_key",
    "rubric_revision",
    "rubric_criteria",
    "essay_text",
)
_META_FIELDS = ("intended_level", "case_tags")


def _mark_payload(row: dict) -> dict:
    return {
        "criterion_bands": {key: int(value) for key, value in row["criterion_bands"].items()},
        "overall_band": int(row["overall_band"]),
        "notes": row["notes"],
        "updated_at": row["updated_at"],
    }


class PostgresEssayCalibrationMarkingRepository:
    def __init__(self, database_url: str):
        self.database_url = database_url

    def _connect(self):
        return connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
        )

    # -- reads -------------------------------------------------------------

    def list_samples(self, marker_id: str) -> dict:
        with self._connect() as connection:
            rows = connection.execute(
                """
                select samples.id, samples.sample_key, samples.prompt_key,
                       samples.prompt_title, samples.essay_text,
                       count(marks.id)::int as marker_count,
                       coalesce(bool_or(marks.marker_user_id = %s), false) as marked_by_me,
                       exists (
                           select 1 from english_essay_calibration_resolutions resolutions
                            where resolutions.sample_id = samples.id
                       ) as resolved
                  from english_essay_calibration_samples samples
                  left join english_essay_calibration_marks marks on marks.sample_id = samples.id
                 group by samples.id
                 order by samples.sample_key
                """,
                (UUID(str(marker_id)),),
            ).fetchall()
        return {
            "required_markers": REQUIRED_MARKERS,
            "samples": [
                {
                    "sample_id": row["id"],
                    "sample_key": row["sample_key"],
                    "prompt_key": row["prompt_key"],
                    "prompt_title": row["prompt_title"],
                    "word_count": essay_word_count(row["essay_text"]),
                    "marked_by_me": row["marked_by_me"],
                    "marker_count": row["marker_count"],
                    "marking_complete": row["marker_count"] >= REQUIRED_MARKERS,
                    "resolved": row["resolved"],
                }
                for row in rows
            ],
        }

    def _sample(self, connection, sample_id: UUID) -> dict:
        row = connection.execute(
            "select * from english_essay_calibration_samples where id = %s", (sample_id,)
        ).fetchone()
        if row is None:
            raise EssayMarkingError("sample_not_found", "That sample essay does not exist.", 404)
        return row

    def _marks(self, connection, sample_id: UUID) -> list[dict]:
        return connection.execute(
            """
            select marks.*, coalesce(nullif(trim(profiles.display_name), ''), profiles.email,
                   'Marker') as marker_label
              from english_essay_calibration_marks marks
              left join profiles on profiles.id = marks.marker_user_id
             where marks.sample_id = %s
             order by marks.created_at, marks.marker_user_id
            """,
            (sample_id,),
        ).fetchall()

    def get_sample(self, sample_id: UUID, marker_id: str) -> dict:
        marker = UUID(str(marker_id))
        with self._connect() as connection:
            sample = self._sample(connection, sample_id)
            marks = self._marks(connection, sample_id)
        mine = next((mark for mark in marks if mark["marker_user_id"] == marker), None)
        return {
            "sample_id": sample["id"],
            "sample_key": sample["sample_key"],
            "prompt_key": sample["prompt_key"],
            "prompt_revision": sample["prompt_revision"],
            "prompt_title": sample["prompt_title"],
            "prompt_text": sample["prompt_text"],
            "prompt_instructions": sample["prompt_instructions"],
            "word_count_guidance": sample["word_count_guidance"],
            "rubric_key": sample["rubric_key"],
            "rubric_revision": sample["rubric_revision"],
            "rubric_criteria": sample["rubric_criteria"],
            "essay_text": sample["essay_text"],
            "word_count": essay_word_count(sample["essay_text"]),
            "marker_count": len(marks),
            "required_markers": REQUIRED_MARKERS,
            "marking_complete": len(marks) >= REQUIRED_MARKERS,
            "my_mark": _mark_payload(mine) if mine else None,
        }

    def comparison(self, sample_id: UUID, marker_id: str) -> dict:
        marker = UUID(str(marker_id))
        with self._connect() as connection:
            sample = self._sample(connection, sample_id)
            marks = self._marks(connection, sample_id)
            if not any(mark["marker_user_id"] == marker for mark in marks):
                # Independence: nobody sees other marks, the intended level or case tags
                # before saving their own judgement of this essay.
                raise EssayMarkingError(
                    "own_mark_required",
                    "Save your own mark for this essay before comparing.",
                    403,
                )
            resolution = connection.execute(
                """
                select resolutions.*, coalesce(nullif(trim(profiles.display_name), ''),
                       profiles.email, 'Marker') as resolved_by_label
                  from english_essay_calibration_resolutions resolutions
                  left join profiles on profiles.id = resolutions.resolved_by
                 where resolutions.sample_id = %s
                """,
                (sample_id,),
            ).fetchone()
        marks_payload = [
            {**_mark_payload(mark), "marker_user_id": mark["marker_user_id"]} for mark in marks
        ]
        return {
            "sample_id": sample["id"],
            "sample_key": sample["sample_key"],
            "intended_level": sample["intended_level"],
            "case_tags": list(sample["case_tags"]),
            "required_markers": REQUIRED_MARKERS,
            "marking_complete": len(marks) >= REQUIRED_MARKERS,
            "disagreement_threshold": DISAGREEMENT_THRESHOLD,
            "markers": [
                {
                    **_mark_payload(mark),
                    "marker_user_id": mark["marker_user_id"],
                    "marker_label": mark["marker_label"],
                    "is_me": mark["marker_user_id"] == marker,
                }
                for mark in marks
            ],
            **compare_marks(sample["rubric_criteria"], marks_payload),
            "resolution": (
                {**_mark_payload(resolution), "resolved_by_label": resolution["resolved_by_label"]}
                if resolution
                else None
            ),
        }

    # -- writes ------------------------------------------------------------

    def save_mark(self, sample_id: UUID, marker_id: str, body: SaveEssayMarkRequest) -> dict:
        with self._connect() as connection:
            sample = self._sample(connection, sample_id)
            validate_bands_against_rubric(sample["rubric_criteria"], body.criterion_bands)
            row = connection.execute(
                """
                insert into english_essay_calibration_marks
                    (sample_id, marker_user_id, criterion_bands, overall_band, notes)
                values (%s, %s, %s, %s, %s)
                on conflict (sample_id, marker_user_id) do update
                   set criterion_bands = excluded.criterion_bands,
                       overall_band = excluded.overall_band,
                       notes = excluded.notes
                returning *
                """,
                (
                    sample_id,
                    UUID(str(marker_id)),
                    Jsonb(body.criterion_bands),
                    body.overall_band,
                    body.notes.strip(),
                ),
            ).fetchone()
        return _mark_payload(row)

    def save_resolution(self, sample_id: UUID, marker_id: str, body: SaveEssayMarkRequest) -> dict:
        marker = UUID(str(marker_id))
        with self._connect() as connection:
            sample = self._sample(connection, sample_id)
            marks = self._marks(connection, sample_id)
            if not any(mark["marker_user_id"] == marker for mark in marks):
                raise EssayMarkingError(
                    "own_mark_required",
                    "Save your own mark for this essay before recording an agreed mark.",
                    403,
                )
            if len(marks) < REQUIRED_MARKERS:
                raise EssayMarkingError(
                    "marking_incomplete",
                    "Every required marker must mark this essay before an agreed mark.",
                    409,
                )
            validate_bands_against_rubric(sample["rubric_criteria"], body.criterion_bands)
            connection.execute(
                """
                insert into english_essay_calibration_resolutions
                    (sample_id, criterion_bands, overall_band, notes, resolved_by)
                values (%s, %s, %s, %s, %s)
                on conflict (sample_id) do update
                   set criterion_bands = excluded.criterion_bands,
                       overall_band = excluded.overall_band,
                       notes = excluded.notes,
                       resolved_by = excluded.resolved_by
                """,
                (
                    sample_id,
                    Jsonb(body.criterion_bands),
                    body.overall_band,
                    body.notes.strip(),
                    marker,
                ),
            )
        return self.comparison(sample_id, marker_id)

    # -- scripts -----------------------------------------------------------

    def upsert_samples(self, samples: list[dict]) -> dict[str, int]:
        """Insert or update samples by key in one transaction; never prints essay text.

        A sample that already has marks keeps its essay, prompt and rubric: changing what
        was marked would silently invalidate those marks.
        """

        counts = {"inserted": 0, "updated": 0, "unchanged": 0}
        with self._connect() as connection:
            for sample in samples:
                existing = connection.execute(
                    """
                    select samples.*, (select count(*) from english_essay_calibration_marks marks
                                        where marks.sample_id = samples.id)::int as mark_count
                      from english_essay_calibration_samples samples
                     where sample_key = %s
                     for update
                    """,
                    (sample["sample_key"],),
                ).fetchone()
                values = {
                    **sample,
                    "prompt_instructions": Jsonb(sample["prompt_instructions"]),
                    "rubric_criteria": Jsonb(sample["rubric_criteria"]),
                }
                if existing is None:
                    columns = ("sample_key", *_CONTENT_FIELDS, *_META_FIELDS)
                    connection.execute(
                        f"insert into english_essay_calibration_samples ({', '.join(columns)}) "
                        f"values ({', '.join(['%s'] * len(columns))})",
                        tuple(values[column] for column in columns),
                    )
                    counts["inserted"] += 1
                    continue
                content_changed = any(existing[field] != sample[field] for field in _CONTENT_FIELDS)
                meta_changed = any(
                    list(existing[field]) != list(sample[field])
                    if field == "case_tags"
                    else existing[field] != sample[field]
                    for field in _META_FIELDS
                )
                if content_changed and existing["mark_count"]:
                    raise EssayMarkingError(
                        "marked_sample_changed",
                        f"Sample {sample['sample_key']} already has marks; its essay, prompt "
                        "and rubric cannot change. Use a new sample key instead.",
                        409,
                    )
                if not (content_changed or meta_changed):
                    counts["unchanged"] += 1
                    continue
                fields = (*_CONTENT_FIELDS, *_META_FIELDS)
                connection.execute(
                    "update english_essay_calibration_samples set "
                    + ", ".join(f"{field} = %s" for field in fields)
                    + ", updated_at = clock_timestamp() where id = %s",
                    (*(values[field] for field in fields), existing["id"]),
                )
                counts["updated"] += 1
        return counts

    def export_entries(self) -> list[tuple[dict, list[dict], dict | None]]:
        with self._connect() as connection:
            samples = connection.execute(
                "select * from english_essay_calibration_samples order by sample_key"
            ).fetchall()
            marks = connection.execute(
                "select * from english_essay_calibration_marks order by created_at"
            ).fetchall()
            resolutions = connection.execute(
                "select * from english_essay_calibration_resolutions"
            ).fetchall()
        marks_by_sample: dict[Any, list[dict]] = {}
        for mark in marks:
            marks_by_sample.setdefault(mark["sample_id"], []).append(_mark_payload(mark))
        resolution_by_sample = {row["sample_id"]: _mark_payload(row) for row in resolutions}
        return [
            (
                {**sample, "case_tags": list(sample["case_tags"])},
                marks_by_sample.get(sample["id"], []),
                resolution_by_sample.get(sample["id"]),
            )
            for sample in samples
        ]
