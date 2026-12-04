"""GAT foundation contracts. Timing and reasoning families belong to the future blueprint."""

from __future__ import annotations

import hashlib
import json
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Key = Annotated[str, StringConstraints(pattern=r"^gat-[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=120)]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8000)]
ChoiceKey = Annotated[str, StringConstraints(pattern=r"^[A-Z]$")]
Role = Literal["practice", "baseline", "endline"]


def digest(value) -> str:
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


class GatModel(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class GatProvenance(GatModel):
    author: Text
    rights: Literal["original", "licensed"]
    source_reference: Text
    license_reference: Text | None = None

    @model_validator(mode="after")
    def licensed_reference(self):
        if self.rights == "licensed" and not self.license_reference:
            raise ValueError("Licensed items require a license reference")
        return self


class GatChoice(GatModel):
    key: ChoiceKey
    text: Text


class GatQuestion(GatModel):
    stable_key: Key
    revision: int = Field(ge=1)
    status: Literal["draft"] = "draft"
    role: Role
    family: Key
    prompt: Text
    choices: list[GatChoice] = Field(min_length=2, max_length=8)
    correct_choice: ChoiceKey
    explanation: Text
    marks: int = Field(ge=1, le=10)
    provenance: GatProvenance

    @model_validator(mode="after")
    def unique_answer(self):
        keys = [choice.key for choice in self.choices]
        texts = [" ".join(choice.text.casefold().split()) for choice in self.choices]
        if len(set(keys)) != len(keys) or len(set(texts)) != len(texts):
            raise ValueError("Choices must have distinct keys and text")
        if self.correct_choice not in keys:
            raise ValueError("Correct choice must identify exactly one option")
        return self


class GatItemReference(GatModel):
    question_key: Key
    question_revision: int = Field(ge=1)


class GatForm(GatModel):
    stable_key: Key
    revision: int = Field(ge=1)
    status: Literal["draft"] = "draft"
    purpose: Role
    title: Text
    instructions: Text
    duration_seconds: int = Field(ge=1, le=28800)
    items: list[GatItemReference] = Field(min_length=1, max_length=200)


class GatCatalogue(GatModel):
    schema_version: Literal["1.0.0"] = "1.0.0"
    subject: Literal["GAT"] = "GAT"
    questions: list[GatQuestion] = Field(min_length=1)
    forms: list[GatForm] = Field(min_length=1)

    @model_validator(mode="after")
    def protected_inventory(self):
        by_key = {q.stable_key: q for q in self.questions}
        if len(by_key) != len(self.questions):
            raise ValueError("One current revision per question key is required")
        if len({f.stable_key for f in self.forms}) != len(self.forms):
            raise ValueError("One current revision per form key is required")
        seen_prompts = set()
        for question in self.questions:
            # Ignore opaque option keys and ordering when detecting exact clones.
            identity = (
                " ".join(question.prompt.casefold().split()),
                tuple(sorted(" ".join(c.text.casefold().split()) for c in question.choices)),
            )
            if identity in seen_prompts:
                raise ValueError("Duplicate question content cannot separate protected pools")
            seen_prompts.add(identity)
        assigned = set()
        for form in self.forms:
            keys = [item.question_key for item in form.items]
            if len(set(keys)) != len(keys):
                raise ValueError("A form cannot repeat a question")
            for item in form.items:
                question = by_key.get(item.question_key)
                if question is None or question.revision != item.question_revision:
                    raise ValueError("Every form item must pin an existing question revision")
                if question.role != form.purpose:
                    raise ValueError("Practice, baseline and endline inventories must be isolated")
                assigned.add(item.question_key)
        if assigned != set(by_key):
            raise ValueError("Every question must belong to at least one matching form")
        return self


def question_hash(question: GatQuestion) -> str:
    return digest(question.model_dump(mode="json"))


def question_identity(question: GatQuestion) -> str:
    """Ignore keys, labels and option ordering when checking protected exposure."""
    return digest(
        {
            "prompt": " ".join(question.prompt.casefold().split()),
            "choices": sorted(" ".join(c.text.casefold().split()) for c in question.choices),
        }
    )


def form_hash(form: GatForm, questions: dict[str, GatQuestion]) -> str:
    return digest(
        {
            "form": form.model_dump(mode="json"),
            "question_hashes": [question_hash(questions[i.question_key]) for i in form.items],
        }
    )
