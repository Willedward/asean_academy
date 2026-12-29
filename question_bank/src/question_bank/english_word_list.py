"""Daily word list contract and validation for the Sec 3-entry English route.

The word list is content only: a curated set of words grouped into themes, each
theme carrying an ordered sequence that a learner follows five words a day with
spaced review. This module checks the file; it does not schedule reviews.
"""

from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Literal

from pydantic import Field, ValidationError

from .english_models import EnglishModel, EnglishProvenance

WORD_LIST_FOLDER = "word_list"
MIN_WORDS = 400
MAX_WORDS = 600
MAX_MEANING_WORDS = 15
MAX_EXAMPLE_WORDS = 20
MAX_NOTE_WORDS = 30
ID_PATTERN = re.compile(r"^wl-(?P<code>[a-z]{3,6})-(?P<number>\d{3})$")
_TOKEN = re.compile(r"[a-z]+(?:[-'][a-z]+)*")

PartOfSpeech = Literal[
    "noun", "verb", "adjective", "adverb", "conjunction", "preposition", "phrase"
]


class WordListEntry(EnglishModel):
    id: str = Field(min_length=1)
    word: str = Field(min_length=1)
    part_of_speech: PartOfSpeech
    theme: str = Field(min_length=1)
    tier: int = Field(ge=1, le=3)
    meaning: str = Field(min_length=1)
    example: str = Field(min_length=1)
    word_family: list[str] = Field(default_factory=list)
    collocation: str = Field(min_length=1)
    note_for_indonesian_speakers: str | None = Field(default=None, min_length=1)


class WordListTheme(EnglishModel):
    key: str = Field(pattern=r"^[a-z][a-z_]*$")
    title: str = Field(min_length=1)
    description: str = Field(min_length=1)
    sequence: list[str] = Field(min_length=1)


class EnglishWordList(EnglishModel):
    schema_version: Literal["1.0.0"]
    list_key: str = Field(pattern=r"^[a-z0-9][a-z0-9-]*$")
    revision: int = Field(ge=1)
    title: str = Field(min_length=1)
    curriculum_version: str = Field(min_length=1)
    audience_band: Literal["secondary_school"]
    status: Literal["draft", "reviewed", "published"]
    description: str = Field(min_length=1)
    words_per_day: int = Field(ge=1, le=10)
    review_intervals_days: list[int] = Field(min_length=1)
    spelling: Literal["british"]
    provenance: EnglishProvenance
    themes: list[WordListTheme] = Field(min_length=1)
    entries: list[WordListEntry] = Field(min_length=1)


@dataclass(frozen=True)
class WordListIssue:
    severity: str
    code: str
    path: str
    message: str


@dataclass
class WordListReport:
    word_list: EnglishWordList | None = None
    issues: list[WordListIssue] = field(default_factory=list)

    @property
    def errors(self):
        return [issue for issue in self.issues if issue.severity == "error"]

    @property
    def valid(self):
        return not self.errors

    def as_dict(self):
        counts = {}
        if self.word_list is not None:
            for theme in self.word_list.themes:
                counts[theme.key] = len(theme.sequence)
        return {
            "valid": self.valid,
            "entry_count": len(self.word_list.entries) if self.word_list else 0,
            "theme_counts": counts,
            "error_count": len(self.errors),
            "issues": [asdict(issue) for issue in self.issues],
        }


def _word_count(text: str) -> int:
    return len(text.split())


def _tokens(text: str) -> list[str]:
    return _TOKEN.findall(text.lower().replace("’", "'"))


def _token_variants(tokens: list[str]) -> set[str]:
    """Tokens plus possessive-free and hyphen-split parts (referee's, self-discipline)."""
    variants = set(tokens)
    for token in tokens:
        if token.endswith("'s"):
            variants.add(token[:-2])
        variants.update(part for part in re.split(r"[-']", token) if part)
    return variants


def _contains_form(text: str, forms) -> bool:
    """True when text contains one of the forms as a whole word or phrase."""
    tokens = _tokens(text)
    token_set = _token_variants(tokens)
    joined = " ".join(tokens)
    for form in forms:
        form_tokens = _tokens(form)
        if not form_tokens:
            continue
        if len(form_tokens) == 1 and form_tokens[0] in token_set:
            return True
        if len(form_tokens) > 1 and re.search(
            rf"(?<![a-z'-]){re.escape(' '.join(form_tokens))}(?![a-z'-])", joined
        ):
            return True
    return False


def _issue(report, code, path, message, severity="error"):
    report.issues.append(WordListIssue(severity, code, path, message))


def validate_word_list(
    path: Path,
    *,
    sources_path: Path | None = None,
    min_words: int = MIN_WORDS,
    max_words: int = MAX_WORDS,
) -> WordListReport:
    """Validate one word-list file. ``sources_path`` checks provenance refs."""
    report = WordListReport()
    try:
        word_list = EnglishWordList.model_validate_json(Path(path).read_text())
    except (OSError, ValueError, ValidationError) as exc:
        _issue(report, "word_list_schema", str(path), str(exc))
        return report
    report.word_list = word_list

    intervals = word_list.review_intervals_days
    if any(value < 1 for value in intervals) or intervals != sorted(set(intervals)):
        _issue(
            report,
            "review_intervals",
            "review_intervals_days",
            "review intervals must be positive and strictly increasing",
        )

    if sources_path is not None:
        known = {
            source["source_key"] for source in json.loads(Path(sources_path).read_text())["sources"]
        }
        for ref in word_list.provenance.source_refs:
            if ref not in known:
                _issue(report, "unknown_source", "provenance.source_refs", ref)

    count = len(word_list.entries)
    if not min_words <= count <= max_words:
        _issue(
            report, "entry_count", "entries", f"{count} entries; expected {min_words}-{max_words}"
        )

    theme_keys = [theme.key for theme in word_list.themes]
    if len(theme_keys) != len(set(theme_keys)):
        _issue(report, "duplicate_theme", "themes", "theme keys must be unique")
    themes = set(theme_keys)

    by_id = {}
    seen_words = {}
    theme_codes: dict[str, str] = {}
    for index, entry in enumerate(word_list.entries):
        where = f"entries[{index}] {entry.id}"
        if entry.id in by_id:
            _issue(report, "duplicate_id", where, "id is used more than once")
        by_id[entry.id] = entry
        word_key = entry.word.strip().lower()
        if word_key in seen_words:
            _issue(
                report,
                "duplicate_word",
                where,
                f"{entry.word!r} already used by {seen_words[word_key]}",
            )
        seen_words.setdefault(word_key, entry.id)

        match = ID_PATTERN.match(entry.id)
        if not match:
            _issue(report, "id_format", where, "id must look like wl-feel-001")
        if entry.theme not in themes:
            _issue(report, "unknown_theme", where, f"theme {entry.theme!r} is not declared")
        elif match:
            code = theme_codes.setdefault(entry.theme, match["code"])
            if code != match["code"]:
                _issue(
                    report,
                    "id_theme_code",
                    where,
                    f"id code {match['code']!r} differs from {code!r} used for this theme",
                )

        if entry.word != entry.word.strip() or "  " in entry.word:
            _issue(report, "word_whitespace", where, "word has stray whitespace")
        if _word_count(entry.meaning) > MAX_MEANING_WORDS:
            _issue(report, "meaning_length", where, f"meaning exceeds {MAX_MEANING_WORDS} words")
        if _word_count(entry.example) > MAX_EXAMPLE_WORDS:
            _issue(report, "example_length", where, f"example exceeds {MAX_EXAMPLE_WORDS} words")
        if not entry.example[0].isupper() or entry.example[-1] not in ".!?":
            _issue(
                report,
                "example_sentence",
                where,
                "example must start with a capital and end with . ! or ?",
            )
        note = entry.note_for_indonesian_speakers
        if note is not None and _word_count(note) > MAX_NOTE_WORDS:
            _issue(report, "note_length", where, f"note exceeds {MAX_NOTE_WORDS} words")

        family = [form.strip().lower() for form in entry.word_family]
        if (
            len(family) != len(set(family))
            or word_key in family
            or any(not form for form in family)
        ):
            _issue(
                report,
                "word_family",
                where,
                "word_family must be unique, non-empty and exclude the headword",
            )
        forms = [entry.word, *entry.word_family]
        if not _contains_form(entry.example, forms):
            _issue(
                report,
                "example_missing_word",
                where,
                "example must use the word or a form listed in word_family",
            )
        if not _contains_form(entry.collocation, forms):
            _issue(
                report,
                "collocation_missing_word",
                where,
                "collocation must use the word or a form listed in word_family",
            )

    placed: dict[str, str] = {}
    for theme in word_list.themes:
        where = f"themes.{theme.key}.sequence"
        previous_tier = 0
        for entry_id in theme.sequence:
            if entry_id in placed:
                _issue(
                    report,
                    "sequence_duplicate",
                    where,
                    f"{entry_id} already placed in {placed[entry_id]}",
                )
                continue
            placed[entry_id] = theme.key
            entry = by_id.get(entry_id)
            if entry is None:
                _issue(report, "sequence_unknown_id", where, entry_id)
                continue
            if entry.theme != theme.key:
                _issue(
                    report, "sequence_wrong_theme", where, f"{entry_id} belongs to {entry.theme}"
                )
            if entry.tier < previous_tier:
                _issue(
                    report,
                    "sequence_tier_order",
                    where,
                    f"{entry_id} (tier {entry.tier}) follows a tier {previous_tier} word",
                )
            previous_tier = max(previous_tier, entry.tier)
    for entry_id in by_id:
        if entry_id not in placed:
            _issue(report, "sequence_missing", "themes", f"{entry_id} is not in any theme sequence")
    return report


def validate_word_lists(english_root: Path) -> list[tuple[Path, WordListReport]]:
    """Validate every word-list file under ``<english_root>/word_list``."""
    sources = english_root / "sources.json"
    return [
        (path, validate_word_list(path, sources_path=sources if sources.exists() else None))
        for path in sorted((english_root / WORD_LIST_FOLDER).glob("*.json"))
    ]


def word_list_overlap(word_list: EnglishWordList, english_root: Path) -> dict:
    """Report list words already tested as ev targets or offered in eb banks."""
    ev_targets: set[str] = set()
    eb_words: set[str] = set()
    for path in sorted((english_root / "questions").glob("e[vb]-*.json")):
        question = json.loads(path.read_text())
        for part in question.get("parts", []):
            if path.name.startswith("ev-"):
                for quoted in re.findall(r"[“\"]([A-Za-z\- ]+)[”\"]", part["prompt"]):
                    ev_targets.add(quoted.strip().lower())
            else:
                for option in part.get("response", {}).get("options", []):
                    eb_words.add(option["text"].strip().lower())
    words = {entry.word.lower() for entry in word_list.entries}
    return {
        "ev_targets": sorted(words & ev_targets),
        "eb_bank_words": sorted(words & eb_words),
    }
