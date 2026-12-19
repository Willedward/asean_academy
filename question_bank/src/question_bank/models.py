"""Strict source contracts for authored mathematics questions."""

import re
from datetime import datetime
from pathlib import PurePosixPath
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .difficulty import DIFFICULTY_LEVELS

SCHEMA_VERSION = "1.0.0"
OUTCOME_PATTERN = r"^[0-9]+\.[0-9]+$"
TOPIC_PATTERN = r"^[NGS][0-9]+$"
QUESTION_KEY_PATTERN = r"^[ngs][0-9]+-l[1-5]-[0-9]{2,4}$"
BANK_KEY_PATTERN = r"^g3-sec[12]-[ngs][0-9]+-v[0-9]+$"


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class TextBlock(Model):
    type: Literal["text"]
    text: str = Field(min_length=1)


class InlineMathBlock(Model):
    type: Literal["inline_math"]
    latex: str = Field(min_length=1)


class DisplayMathBlock(Model):
    type: Literal["display_math"]
    latex: str = Field(min_length=1)


class AssetReferenceBlock(Model):
    type: Literal["asset_ref"]
    asset_key: str = Field(min_length=1)


ContentBlock = Annotated[
    TextBlock | InlineMathBlock | DisplayMathBlock | AssetReferenceBlock,
    Field(discriminator="type"),
]


class UnitSpec(Model):
    canonical: str = Field(min_length=1)
    accepted: list[str] = Field(min_length=1)
    required: bool

    @model_validator(mode="after")
    def canonical_is_accepted(self):
        if self.canonical not in self.accepted:
            raise ValueError("The canonical unit must be included in accepted units")
        if len(set(self.accepted)) != len(self.accepted):
            raise ValueError("Accepted units must be unique")
        return self


NumericMode = Literal["exact_numeric", "absolute_tolerance", "rounded_dp", "rounded_sf"]
ExpressionMode = Literal[
    "symbolic_equivalence",
    "prime_factorisation",
    "ordered_numeric_list",
    "exact_relation",
    "exact_ratio",
    "exact_surd",
]
"""``exact_surd``: a number written exactly with square roots and/or pi, such as 5\\sqrt{2},
3+2\\sqrt{3}, \\frac{\\sqrt{3}}{2} or 12\\pi. Any equal exact value is accepted, whatever its
form (sqrt(50) and 10/sqrt(2) both equal 5\\sqrt{2}); a decimal approximation is incorrect. The
response has no variables and an empty ``checker_config``.
"""
SYMBOLIC_FORMS = (
    "any",
    "expanded",
    "factorised",
    "factorised_completely",
    "simplified_fraction",
    "simplest_fraction",
)
"""Values of ``checker_config["form"]`` for ``symbolic_equivalence``; ``any`` is the default.

- ``any``: every equivalent expression is accepted.
- ``expanded``: a sum of terms with like terms collected and no brackets, such as 6x^2+7x-20.
  A written coefficient fraction must be in lowest terms (5x/4, not 10x/8).
- ``factorised``: a product of at least two factors, at least one a bracketed sum.
- ``factorised_completely``: factorised, every bracket primitive (integer coefficients with no
  common factor and no common letter), no one-letter quadratic bracket with a rational root,
  and no fewer non-constant factors than the canonical answer.
- ``simplified_fraction``: expanded, factorised, or a single fraction N/D in lowest terms;
  coefficient fractions are in lowest terms too (2a/3, not 6a/9).
- ``simplest_fraction``: a number written as one fraction of whole numbers in lowest terms, or a
  whole number (1/2, not 2/4, 0.5 or 2/1).
"""


class NumericResponse(Model):
    type: Literal["numeric"]
    comparison_mode: NumericMode
    canonical_answer: str = Field(min_length=1)
    canonical_latex: str = Field(min_length=1)
    accepted_answers: list[str] = Field(default_factory=list)
    absolute_tolerance: str | None = Field(
        default=None, pattern=r"^(0|[0-9]+(?:\.[0-9]+)?)$"
    )
    rounding_precision: int | None = Field(default=None, ge=0, le=15)
    unit: UnitSpec | None = None

    @model_validator(mode="after")
    def mode_has_configuration(self):
        if self.comparison_mode == "absolute_tolerance" and self.absolute_tolerance is None:
            raise ValueError("absolute_tolerance mode requires absolute_tolerance")
        if self.comparison_mode in {"rounded_dp", "rounded_sf"}:
            if self.rounding_precision is None:
                raise ValueError("A rounded answer requires rounding_precision")
        if len(set(self.accepted_answers)) != len(self.accepted_answers):
            raise ValueError("Accepted answers must be unique")
        return self


class AlgebraicResponse(Model):
    type: Literal["algebraic_expression"]
    comparison_mode: ExpressionMode
    canonical_expression: str = Field(min_length=1)
    canonical_latex: str = Field(min_length=1)
    variables: list[str]
    domain_constraints: list[str]
    accepted_equivalents: list[str]
    checker_config: dict

    @model_validator(mode="after")
    def checker_is_configured(self):
        if len(set(self.variables)) != len(self.variables):
            raise ValueError("Variables must be unique")
        if len(set(self.accepted_equivalents)) != len(self.accepted_equivalents):
            raise ValueError("Accepted equivalents must be unique")
        if self.comparison_mode == "symbolic_equivalence":
            unknown = sorted(set(self.checker_config) - {"form"})
            if unknown:
                raise ValueError(
                    f"Symbolic equivalence checker_config supports only 'form'; found {unknown}"
                )
            if self.checker_config.get("form", "any") not in SYMBOLIC_FORMS:
                raise ValueError(f"Symbolic equivalence form must be one of {list(SYMBOLIC_FORMS)}")
        elif "form" in self.checker_config:
            raise ValueError("Only symbolic_equivalence responses can declare a form")
        if self.comparison_mode == "exact_surd":
            if self.variables:
                raise ValueError("An exact_surd answer is a number and cannot declare variables")
            if self.checker_config:
                raise ValueError("An exact_surd answer takes an empty checker_config")
        if self.comparison_mode == "prime_factorisation":
            if self.checker_config.get("require_prime_bases") is not True:
                raise ValueError("Prime factorisation must require prime bases")
        if self.comparison_mode == "ordered_numeric_list":
            if self.checker_config.get("order") not in {"ascending", "descending"}:
                raise ValueError("Ordered list checker requires ascending or descending order")
        if self.comparison_mode == "exact_relation":
            allowed = self.checker_config.get("allowed_operators")
            if not isinstance(allowed, list) or not allowed:
                raise ValueError("Exact relation checker requires allowed_operators")
        if self.comparison_mode == "exact_ratio":
            terms = self.checker_config.get("terms")
            if terms not in {2, 3}:
                raise ValueError("Exact ratio checker requires two or three terms")
            require_simplest = self.checker_config.get("require_simplest_integer_terms")
            if not isinstance(require_simplest, bool):
                raise ValueError("Exact ratio checker must declare whether simplest terms are required")
        return self


Response = Annotated[NumericResponse | AlgebraicResponse, Field(discriminator="type")]


class Hint(Model):
    stage: Literal[1, 2]
    content: list[ContentBlock] = Field(min_length=1)


class SolutionStep(Model):
    position: int = Field(ge=1)
    content: list[ContentBlock] = Field(min_length=1)
    mark_type: Literal["B", "M", "A"] | None
    mark_value: int = Field(ge=0, le=5)

    @model_validator(mode="after")
    def mark_annotation_is_consistent(self):
        if (self.mark_type is None) != (self.mark_value == 0):
            raise ValueError("A marked step needs a mark type and a positive mark value")
        return self


class QuestionPart(Model):
    position: int = Field(ge=1)
    label: str | None = Field(default=None, pattern=r"^[a-z](?:\([ivx]+\))?$")
    prompt: list[ContentBlock] = Field(min_length=1)
    marks: int = Field(ge=1, le=15)
    primary_outcome: str = Field(pattern=OUTCOME_PATTERN)
    secondary_outcomes: list[str]
    response: Response
    hints: tuple[Hint, Hint]
    solution: list[SolutionStep] = Field(min_length=1)

    @model_validator(mode="after")
    def part_is_consistent(self):
        if any(
            re.fullmatch(OUTCOME_PATTERN, code) is None
            for code in self.secondary_outcomes
        ):
            raise ValueError("Secondary outcome codes must use the numeric syllabus format")
        if self.primary_outcome in self.secondary_outcomes:
            raise ValueError("The primary outcome cannot also be secondary")
        if len(set(self.secondary_outcomes)) != len(self.secondary_outcomes):
            raise ValueError("Secondary outcomes must be unique")
        if [hint.stage for hint in self.hints] != [1, 2]:
            raise ValueError("Hints must contain stage 1 followed by stage 2")
        positions = [step.position for step in self.solution]
        if positions != list(range(1, len(positions) + 1)):
            raise ValueError("Solution-step positions must be consecutive from 1")
        if sum(step.mark_value for step in self.solution) != self.marks:
            raise ValueError("Solution-step marks must add up to the part marks")
        return self


class Asset(Model):
    asset_key: str = Field(min_length=1)
    kind: Literal["number_line", "geometry", "chart", "table", "image"]
    format: Literal["svg", "png", "webp"]
    path: str = Field(min_length=1)
    alt_text: str = Field(min_length=1)
    generation_spec: dict
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    width: int | None = Field(default=None, ge=1)
    height: int | None = Field(default=None, ge=1)

    @model_validator(mode="after")
    def path_is_relative(self):
        path = PurePosixPath(self.path)
        if path.is_absolute() or ".." in path.parts:
            raise ValueError("Asset paths must be relative and cannot contain '..'")
        if path.suffix.lower() != f".{self.format}":
            raise ValueError("Asset path extension must match its format")
        return self


class Provenance(Model):
    authoring_method: Literal["original_generated"]
    style_references: list[str] = Field(min_length=1)
    created_at: datetime
    authored_by: str = Field(min_length=1)
    reviewed_at: datetime | None = None
    reviewed_by: str | None = None
    review_notes: str | None = None

    @model_validator(mode="after")
    def review_fields_match(self):
        if (self.reviewed_at is None) != (self.reviewed_by is None):
            raise ValueError("reviewed_at and reviewed_by must be supplied together")
        return self


class Question(Model):
    schema_version: Literal["1.0.0"] = SCHEMA_VERSION
    revision: int = Field(ge=1)
    stable_key: str = Field(pattern=QUESTION_KEY_PATTERN)
    bank_key: str = Field(pattern=BANK_KEY_PATTERN)
    curriculum_version: str = Field(pattern=r"^[a-z0-9_]+$")
    school_level: Literal["secondary_1", "secondary_2"]
    topic_code: str = Field(pattern=TOPIC_PATTERN)
    primary_outcome: str = Field(pattern=OUTCOME_PATTERN)
    title: str = Field(min_length=1, max_length=160)
    difficulty: int = Field(ge=min(DIFFICULTY_LEVELS), le=max(DIFFICULTY_LEVELS))
    calculator_allowed: bool
    question_type: Literal["structured"]
    status: Literal["draft", "reviewed", "published", "retired"]
    stem: list[ContentBlock]
    parts: list[QuestionPart] = Field(min_length=1)
    total_marks: int = Field(ge=1, le=30)
    assets: list[Asset]
    provenance: Provenance

    @model_validator(mode="after")
    def question_is_consistent(self):
        key_match = re.fullmatch(QUESTION_KEY_PATTERN, self.stable_key)
        key_topic, _, _ = key_match.group(0).split("-")
        if key_topic.upper() != self.topic_code:
            raise ValueError("Stable-key topic must match topic_code")
        # The key's level digit records the difficulty the key was planned at and never changes.
        # ``difficulty`` is authoritative and may be re-rated (William, December 2026).
        expected_bank_prefix = (
            f"g3-sec{self.school_level[-1]}-{self.topic_code.lower()}-v"
        )
        if not self.bank_key.startswith(expected_bank_prefix):
            raise ValueError("Bank key must match school_level and topic_code")
        positions = [part.position for part in self.parts]
        if positions != list(range(1, len(positions) + 1)):
            raise ValueError("Part positions must be consecutive from 1")
        labels = [part.label for part in self.parts if part.label is not None]
        if len(labels) != len(set(labels)):
            raise ValueError("Part labels must be unique")
        if sum(part.marks for part in self.parts) != self.total_marks:
            raise ValueError("Part marks must add up to total_marks")
        if self.primary_outcome not in {part.primary_outcome for part in self.parts}:
            raise ValueError("At least one part must assess the question's primary outcome")
        asset_keys = [asset.asset_key for asset in self.assets]
        if len(asset_keys) != len(set(asset_keys)):
            raise ValueError("Asset keys must be unique")
        references = {
            block.asset_key
            for blocks in [self.stem, *(part.prompt for part in self.parts)]
            for block in blocks
            if isinstance(block, AssetReferenceBlock)
        }
        missing = references - set(asset_keys)
        if missing:
            raise ValueError(f"Missing assets for references: {sorted(missing)}")
        if self.status in {"reviewed", "published"} and self.provenance.reviewed_at is None:
            raise ValueError("Reviewed and published questions require review provenance")
        return self
