"""GAT content contract v2: picture questions, practice and rotating test sets.

Contract v1 (``gat_models``) stays as the draft-only text fixture. This one holds the real
bank. Nothing here approves or publishes: ``status`` changes in Git after people approve the
exact revision, and the importer checks their recorded decisions before it accepts it.

The status is the only field outside the content hash. Publishing therefore keeps the same
revision and the same hash that the reviewers approved.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, ValidationError, model_validator

from .gat_models import GatModel, Key, Text, digest
from .svg_safety import svg_safety_issues

GAT_BANK_PATH = Path("backend_resources/gat/bank")
QUESTION_KIND = "gat_question"
SET_KIND = "gat_set"

BankChoiceKey = Annotated[str, StringConstraints(pattern=r"^[A-H]$")]
AssetKey = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=80)]
Sha256 = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
AltText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=2000)]
Pool = Literal["practice", "test"]
Status = Literal["draft", "published", "retired"]


class GatBankError(ValueError):
    """The authored bank is invalid, or is not allowed to be released."""


class GatBankGenerator(GatModel):
    """Enough to rebuild a generated question."""

    name: ShortText
    version: ShortText
    kind: ShortText
    seed: int = Field(ge=0)
    settings: dict[str, str | int | bool]


class GatBankProvenance(GatModel):
    author: ShortText
    rights: Literal["original", "licensed"]
    source_reference: ShortText
    license_reference: ShortText | None = None
    generator: GatBankGenerator | None = None

    @model_validator(mode="after")
    def licensed_reference(self):
        if self.rights == "licensed" and not self.license_reference:
            raise ValueError("Licensed items require a license reference")
        return self


class GatBankPicture(GatModel):
    asset_key: AssetKey
    sha256: Sha256


class GatBankQuestionPicture(GatBankPicture):
    alt_text: AltText


class GatBankChoice(GatModel):
    """``text`` is what the learner reads, or the picture's accessible name."""

    key: BankChoiceKey
    text: ShortText
    picture: GatBankPicture | None = None


class GatBankType(GatModel):
    key: Key
    name: ShortText


def _words(value: str) -> str:
    return " ".join(value.casefold().split())


def _mentions(text: str, phrase: str) -> bool:
    """The phrase as whole words, so 4 is found in "2, 4." but not in 45 or 4.5."""

    return bool(re.search(rf"(?<!\w)(?<!\d\.){re.escape(_words(phrase))}(?!\w|\.\d)", _words(text)))


class GatBankQuestion(GatModel):
    stable_key: Key
    revision: int = Field(ge=1)
    status: Status = "draft"
    pool: Pool
    type_key: Key
    difficulty: int = Field(ge=1, le=5)
    prompt: ShortText
    picture: GatBankQuestionPicture | None = None
    choices: list[GatBankChoice]
    correct_choice: BankChoiceKey
    explanation: Text
    marks: int = Field(default=1, ge=1, le=10)
    provenance: GatBankProvenance

    @property
    def pictures(self) -> list[GatBankPicture]:
        own = [self.picture] if self.picture else []
        return own + [choice.picture for choice in self.choices if choice.picture]

    @model_validator(mode="after")
    def one_fair_answer(self):
        if len(self.choices) not in (5, 6, 8):
            raise ValueError("A question needs 5, 6 or 8 choices")
        keys = [choice.key for choice in self.choices]
        if keys != list("ABCDEFGH"[: len(keys)]):
            raise ValueError("Choices must be lettered in order from A")
        if len({_words(choice.text) for choice in self.choices}) != len(self.choices):
            raise ValueError("Every choice needs a different text or accessible name")
        with_picture = [choice.picture for choice in self.choices if choice.picture]
        if with_picture and len(with_picture) != len(self.choices):
            raise ValueError("Either every choice is a picture or none is")
        if len({picture.sha256 for picture in with_picture}) != len(with_picture):
            raise ValueError("Two choices show the same picture")
        if len({picture.asset_key for picture in self.pictures}) != len(self.pictures):
            raise ValueError("Asset keys must be different within a question")
        if self.correct_choice not in keys:
            raise ValueError("Correct choice must identify exactly one option")
        self._no_giveaway()
        return self

    def _no_giveaway(self):
        shown = [self.prompt] + ([self.picture.alt_text] if self.picture else [])
        correct = next(c for c in self.choices if c.key == self.correct_choice)
        for text in shown:
            if re.search(r"\b(?:answer|correct|solution)\b", text, re.IGNORECASE):
                raise ValueError("The prompt and alt text must not mention the answer")
            # A described grid may legitimately repeat a picture, so only text choices are compared.
            if correct.picture is None:
                named = [choice for choice in self.choices if _mentions(text, choice.text)]
                if named == [correct]:
                    raise ValueError("Only the right choice appears in the prompt or alt text")
        for choice in self.choices:
            if re.search(r"\b(?:correct|wrong|right answer)\b", choice.text, re.IGNORECASE):
                raise ValueError("A choice must not say whether it is right")


class GatBankItemReference(GatModel):
    question_key: Key
    question_revision: int = Field(ge=1)


class GatBankSet(GatModel):
    """A timed test, or a practice collection. Questions are reviewed and released by set."""

    stable_key: Key
    revision: int = Field(ge=1)
    status: Status = "draft"
    pool: Pool
    title: ShortText
    instructions: ShortText
    # Test sets only: the order in which learners meet them, and the time allowed.
    rotation: int | None = Field(default=None, ge=1, le=1000)
    duration_seconds: int | None = Field(default=None, ge=60, le=28800)
    items: list[GatBankItemReference] = Field(min_length=1, max_length=200)

    @model_validator(mode="after")
    def timing_matches_pool(self):
        timed = self.rotation is not None and self.duration_seconds is not None
        untimed = self.rotation is None and self.duration_seconds is None
        if not (timed if self.pool == "test" else untimed):
            raise ValueError(
                "A test set needs a rotation position and a duration; a practice set has neither"
            )
        if len({item.question_key for item in self.items}) != len(self.items):
            raise ValueError("A set cannot repeat a question")
        return self


class GatBankCatalogue(GatModel):
    """``catalogue.json``: the types and the sets. Questions are separate files."""

    schema_version: Literal["2.0.0"] = "2.0.0"
    subject: Literal["GAT"] = "GAT"
    types: list[GatBankType] = Field(min_length=1)
    sets: list[GatBankSet] = Field(min_length=1)


class GatBank(GatBankCatalogue):
    questions: list[GatBankQuestion] = Field(min_length=1)

    @property
    def type_names(self) -> dict[str, str]:
        return {item.key: item.name for item in self.types}

    @property
    def by_key(self) -> dict[str, GatBankQuestion]:
        return {question.stable_key: question for question in self.questions}

    @model_validator(mode="after")
    def isolated_pools(self):
        names = [_words(item.name) for item in self.types]
        if len(self.type_names) != len(self.types) or len(set(names)) != len(names):
            raise ValueError("Type keys and names must be unique")
        questions = self.by_key
        if len(questions) != len(self.questions):
            raise ValueError("One current revision per question key is required")
        if len({item.stable_key for item in self.sets}) != len(self.sets):
            raise ValueError("One current revision per set key is required")
        rotations = [item.rotation for item in self.sets if item.pool == "test"]
        if len(set(rotations)) != len(rotations):
            raise ValueError("Every test set needs its own rotation position")
        seen: set[str] = set()
        for question in self.questions:
            if question.type_key not in self.type_names:
                raise ValueError(f"{question.stable_key} has an unknown type")
            identity = bank_question_identity(question)
            if identity in seen:
                raise ValueError(f"{question.stable_key} repeats another question")
            seen.add(identity)
        owner: dict[str, str] = {}
        for item_set in self.sets:
            for item in item_set.items:
                question = questions.get(item.question_key)
                if question is None or question.revision != item.question_revision:
                    raise ValueError("Every set item must pin an existing question revision")
                if question.pool != item_set.pool:
                    raise ValueError("Practice and test questions must stay apart")
                if item.question_key in owner:
                    raise ValueError(f"{item.question_key} is in more than one set")
                if question.status != item_set.status:
                    raise ValueError("A set and its questions change status together")
                owner[item.question_key] = item_set.stable_key
        if set(owner) != set(questions):
            raise ValueError("Every question must belong to one set")
        return self

    def set_of(self, question_key: str) -> GatBankSet:
        return next(
            item for item in self.sets if any(i.question_key == question_key for i in item.items)
        )


def _without_status(model: GatModel) -> dict:
    payload = model.model_dump(mode="json")
    payload.pop("status")
    return payload


def bank_question_hash(question: GatBankQuestion) -> str:
    return digest(_without_status(question))


def bank_question_identity(question: GatBankQuestion) -> str:
    """The same puzzle, ignoring keys, wording of letters and the order of the choices."""

    def choice(item: GatBankChoice) -> str:
        return item.picture.sha256 if item.picture else _words(item.text)

    correct = next(c for c in question.choices if c.key == question.correct_choice)
    return digest(
        {
            "picture": question.picture.sha256 if question.picture else _words(question.prompt),
            # With a picture, the same grid and answer is the same puzzle whatever the wrong choices.
            "choices": choice(correct)
            if question.picture
            else sorted(choice(item) for item in question.choices),
        }
    )


def bank_set_hash(item_set: GatBankSet, questions: dict[str, GatBankQuestion]) -> str:
    return digest(
        {
            "set": _without_status(item_set),
            "question_hashes": [
                bank_question_hash(questions[item.question_key]) for item in item_set.items
            ],
        }
    )


def question_fingerprint(question: GatBankQuestion, type_name: str) -> str:
    """What a reviewer approves: this revision, its pictures and the name learners see."""

    return digest(
        {
            "contract": "gat-question-review-v1",
            "content": _without_status(question),
            "type_name": type_name,
        }
    )


def set_fingerprint(item_set: GatBankSet, bank: GatBank) -> str:
    questions, names = bank.by_key, bank.type_names
    return digest(
        {
            "contract": "gat-set-review-v1",
            "content": _without_status(item_set),
            "questions": [
                question_fingerprint(
                    questions[item.question_key], names[questions[item.question_key].type_key]
                )
                for item in item_set.items
            ],
        }
    )


@dataclass(frozen=True)
class GatBankSource:
    """A validated bank together with its checked pictures."""

    bank: GatBank
    # (question key, asset key) -> SVG source
    assets: dict[tuple[str, str], str] = field(repr=False)


def load_gat_bank(root: Path) -> GatBankSource | None:
    """Read and check a bank directory. None when no bank has been authored yet."""

    if not (root / "catalogue.json").is_file():
        return None
    try:
        catalogue = GatBankCatalogue.model_validate_json(
            (root / "catalogue.json").read_text(encoding="utf-8")
        )
        questions = []
        for path in sorted((root / "questions").glob("*.json")):
            question = GatBankQuestion.model_validate_json(path.read_text(encoding="utf-8"))
            if path.stem != question.stable_key:
                raise GatBankError(f"{path.name} must be named after {question.stable_key}")
            questions.append(question)
        bank = GatBank.model_validate(
            {
                **catalogue.model_dump(mode="json"),
                "questions": [question.model_dump(mode="json") for question in questions],
            }
        )
    except ValidationError as exc:
        raise GatBankError(str(exc)) from exc
    return GatBankSource(bank, _load_assets(root / "assets", bank))


def _load_assets(root: Path, bank: GatBank) -> dict[tuple[str, str], str]:
    assets: dict[tuple[str, str], str] = {}
    for question in bank.questions:
        for picture in question.pictures:
            label = f"{question.stable_key}/{picture.asset_key}"
            path = root / question.stable_key / f"{picture.asset_key}.svg"
            if not path.is_file():
                raise GatBankError(f"{label} has no picture file")
            data = path.read_bytes()
            if hashlib.sha256(data).hexdigest() != picture.sha256:
                raise GatBankError(f"{label} does not match its recorded hash")
            source = data.decode("utf-8")
            issues = svg_safety_issues(source)
            if issues:
                raise GatBankError(f"{label}: {'; '.join(issues)}")
            assets[(question.stable_key, picture.asset_key)] = source
    used = {root / key / f"{asset}.svg" for key, asset in assets}
    stray = [path for path in root.glob("**/*") if path.is_file() and path not in used]
    if stray:
        raise GatBankError(f"{stray[0].relative_to(root)} is not used by any question")
    return assets


def write_gat_bank(root: Path, bank: GatBank, assets: dict[tuple[str, str], str]) -> None:
    """Write a bank in the authored layout (used by tests and fixtures)."""

    (root / "questions").mkdir(parents=True, exist_ok=True)
    catalogue = bank.model_dump(mode="json", exclude={"questions"})
    (root / "catalogue.json").write_text(json.dumps(catalogue, indent=2) + "\n", encoding="utf-8")
    for question in bank.questions:
        (root / "questions" / f"{question.stable_key}.json").write_text(
            json.dumps(question.model_dump(mode="json"), indent=2) + "\n", encoding="utf-8"
        )
    for (question_key, asset_key), source in assets.items():
        path = root / "assets" / question_key / f"{asset_key}.svg"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(source.encode("utf-8"))


def main(argv: list[str] | None = None) -> int:
    """``python -m question_bank.gat_bank <directory>``: check a bank without a database."""

    arguments = sys.argv[1:] if argv is None else argv
    if len(arguments) != 1:
        print("Give one bank directory.", file=sys.stderr)
        return 2
    try:
        source = load_gat_bank(Path(arguments[0]))
    except GatBankError as exc:
        print(exc, file=sys.stderr)
        return 1
    if source is None:
        print("There is no catalogue.json in that directory.", file=sys.stderr)
        return 1
    for item in source.bank.sets:
        minutes = f", {item.duration_seconds / 60:g} minutes" if item.duration_seconds else ""
        print(f"{item.status} {item.pool} {item.stable_key}: {len(item.items)} questions{minutes}")
    print(f"Valid: {len(source.bank.questions)} questions, {len(source.assets)} pictures.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
