"""Words: the daily word list practice (19 Dec 2026). Pure rules, no storage.

Each learner day gives up to `words_per_day` new words, in the list's order (themes in order, each theme's
sequence in order, which runs tier 1 to tier 3), plus every word whose review is due. A word's reviews are due
`review_intervals_days` (1, 3, 7, 21) days after it was learned. A wrong review starts the word's ladder again
from that day, at the 1-day step. A word that passes its last review is finished.

Questions are rebuilt from (learner, word, purpose, day), so the server can mark an answer without storing the
question or sending the answer before submission.
"""

from __future__ import annotations

import hashlib
import random
import re
from dataclasses import dataclass, replace
from datetime import date, timedelta

from question_bank.english_word_list import EnglishWordList, WordListEntry

# The list Words serves. Kept here so a second list can be added without changing the routes.
WORD_LIST_KEY = "sec3-entry-words-v1"
OPTION_COUNT = 4
QUESTION_KINDS = ("meaning", "gap", "collocation")
BLANK = "____"


class EnglishWordsError(ValueError):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code = code
        self.status = status


@dataclass(frozen=True)
class WordProgress:
    word_id: str
    step: int
    learned_on: date
    ladder_from: date
    due_on: date | None
    last_answered_on: date
    last_correct: bool
    reviews_correct: int = 0
    reviews_wrong: int = 0


@dataclass(frozen=True)
class WordQuestion:
    kind: str
    word: str | None
    text: str | None
    form_may_change: bool
    options: tuple[str, ...]
    answer: str

    def public(self) -> dict:
        """What the learner sees before answering: never the answer."""
        return {
            "kind": self.kind,
            "word": self.word,
            "text": self.text,
            "form_may_change": self.form_may_change,
            "options": list(self.options),
        }


def _rng(*parts: str) -> random.Random:
    digest = hashlib.sha256(":".join(parts).encode()).hexdigest()
    return random.Random(int(digest[:16], 16))


def _find_form(text: str, forms: list[str]) -> re.Match | None:
    """The first whole-word occurrence of one of the forms (case-insensitive); hyphens and 's are boundaries."""
    for form in forms:
        words = form.strip().split()
        if not words:
            continue
        pattern = r"(?<![A-Za-z])" + r"\s+".join(re.escape(word) for word in words) + r"(?![A-Za-z])"
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match:
            return match
    return None


class WordBook:
    """One validated word list, with its daily order and question builders."""

    def __init__(self, word_list: EnglishWordList):
        self.word_list = word_list
        self.entries: dict[str, WordListEntry] = {entry.id: entry for entry in word_list.entries}
        self.order: list[str] = [word_id for theme in word_list.themes for word_id in theme.sequence]
        self.position = {word_id: index for index, word_id in enumerate(self.order)}
        self.theme_titles = {theme.key: theme.title for theme in word_list.themes}
        self.by_theme: dict[str, list[str]] = {
            theme.key: list(theme.sequence) for theme in word_list.themes
        }
        self.intervals = list(word_list.review_intervals_days)
        self.final_step = len(self.intervals)

    @property
    def list_key(self) -> str:
        return self.word_list.list_key

    def entry(self, word_id: str) -> WordListEntry:
        entry = self.entries.get(word_id)
        if entry is None:
            raise EnglishWordsError("word_not_found", "That word is not in the word list.", 404)
        return entry

    def card(self, word_id: str) -> dict:
        entry = self.entry(word_id)
        return {
            "word_id": entry.id,
            "word": entry.word,
            "part_of_speech": entry.part_of_speech,
            "meaning": entry.meaning,
            "example": entry.example,
            "collocation": entry.collocation,
            "word_family": list(entry.word_family),
            "note_for_indonesian_speakers": entry.note_for_indonesian_speakers,
            "theme_key": entry.theme,
            "theme_title": self.theme_titles.get(entry.theme, entry.theme),
            "tier": entry.tier,
        }

    # ---------- questions ----------

    def _forms(self, entry: WordListEntry) -> list[str]:
        family = sorted(entry.word_family, key=len, reverse=True)
        return [entry.word, *family]

    def _gap(self, entry: WordListEntry, text: str) -> tuple[str, bool] | None:
        match = _find_form(text, self._forms(entry))
        if match is None:
            return None
        gapped = text[: match.start()] + BLANK + text[match.end():]
        return gapped, match.group(0).lower() != entry.word.lower()

    def kinds_for(self, word_id: str) -> list[str]:
        entry = self.entry(word_id)
        kinds = ["meaning"]
        if self._gap(entry, entry.example):
            kinds.append("gap")
        if self._gap(entry, entry.collocation):
            kinds.append("collocation")
        return kinds

    def _distractors(self, entry: WordListEntry, value, rng: random.Random) -> list[str]:
        """Three different values from other words of the same theme, same part of speech first."""
        others = [self.entries[word_id] for word_id in self.by_theme.get(entry.theme, []) if word_id != entry.id]
        rng.shuffle(others)
        others.sort(key=lambda other: other.part_of_speech != entry.part_of_speech)
        target = value(entry)
        taken = {target.lower()}
        forms = {form.lower() for form in self._forms(entry)}
        chosen: list[str] = []
        for other in others:
            candidate = value(other)
            if candidate.lower() in taken or other.word.lower() in forms:
                continue
            taken.add(candidate.lower())
            chosen.append(candidate)
            if len(chosen) == OPTION_COUNT - 1:
                break
        if len(chosen) < OPTION_COUNT - 1:
            # A very small theme: borrow from the rest of the list, in list order.
            for word_id in self.order:
                other = self.entries[word_id]
                candidate = value(other)
                if other.id == entry.id or candidate.lower() in taken or other.word.lower() in forms:
                    continue
                taken.add(candidate.lower())
                chosen.append(candidate)
                if len(chosen) == OPTION_COUNT - 1:
                    break
        return chosen

    def question(self, word_id: str, kind: str, *seed: str) -> WordQuestion:
        entry = self.entry(word_id)
        rng = _rng(word_id, kind, *seed)
        word_text: str | None = None
        text: str | None = None
        changed = False
        if kind == "meaning":
            answer = entry.meaning
            word_text = entry.word
            distractors = self._distractors(entry, lambda item: item.meaning, rng)
        elif kind in {"gap", "collocation"}:
            source = entry.example if kind == "gap" else entry.collocation
            gapped = self._gap(entry, source)
            if gapped is None:
                return self.question(word_id, "meaning", *seed)
            text, changed = gapped
            answer = entry.word
            distractors = self._distractors(entry, lambda item: item.word, rng)
        else:
            raise EnglishWordsError("word_question_kind_invalid", "Unknown question kind.")
        options = [answer, *distractors]
        rng.shuffle(options)
        return WordQuestion(kind, word_text, text, changed, tuple(options), answer)

    def new_word_check(self, word_id: str, learner_id: str, day: date) -> WordQuestion:
        """The one quick check after a new word's card: pick its meaning."""
        return self.question(word_id, "meaning", learner_id, "new", day.isoformat())

    def review_question(self, word_id: str, learner_id: str, day: date) -> WordQuestion:
        """Meaning, gap or collocation, chosen by (learner, word, day), so a word is met in different ways."""
        kinds = self.kinds_for(word_id)
        pick = int(hashlib.sha256(f"{learner_id}:{word_id}:{day.isoformat()}".encode()).hexdigest()[:8], 16)
        return self.question(word_id, kinds[pick % len(kinds)], learner_id, "review", day.isoformat())

    # ---------- the schedule ----------

    def due_after(self, ladder_from: date, step: int) -> date | None:
        return None if step >= self.final_step else ladder_from + timedelta(days=self.intervals[step])

    def learn(self, word_id: str, day: date, correct: bool) -> WordProgress:
        """A new word's card was seen and its check answered: its first review is due tomorrow either way."""
        return WordProgress(
            word_id=word_id, step=0, learned_on=day, ladder_from=day, due_on=self.due_after(day, 0),
            last_answered_on=day, last_correct=correct,
        )

    def review(self, progress: WordProgress, day: date, correct: bool) -> WordProgress:
        if correct:
            step = progress.step + 1
            return replace(
                progress, step=step, due_on=self.due_after(progress.ladder_from, step), last_answered_on=day,
                last_correct=True, reviews_correct=progress.reviews_correct + 1,
            )
        # Wrong: back to the 1-day step, counted from today.
        return replace(
            progress, step=0, ladder_from=day, due_on=self.due_after(day, 0), last_answered_on=day,
            last_correct=False, reviews_wrong=progress.reviews_wrong + 1,
        )

    def new_words_for(self, rows: dict[str, WordProgress], day: date, per_day: int) -> list[str]:
        learned_today = sum(1 for row in rows.values() if row.learned_on == day)
        left = max(0, per_day - learned_today)
        return [word_id for word_id in self.order if word_id not in rows][:left]

    def reviews_for(self, rows: dict[str, WordProgress], day: date) -> list[str]:
        due = [
            row for row in rows.values()
            if row.due_on is not None and row.due_on <= day and row.word_id in self.entries
        ]
        due.sort(key=lambda row: (row.due_on, self.position.get(row.word_id, 0)))
        return [row.word_id for row in due]

    def summary(self, rows: dict[str, WordProgress], day: date) -> dict:
        tomorrow = day + timedelta(days=1)
        return {
            "learned_today": sum(1 for row in rows.values() if row.learned_on == day),
            "learned_total": len(rows),
            "due_today": sum(1 for row in rows.values() if row.due_on is not None and row.due_on <= day),
            "due_tomorrow": sum(1 for row in rows.values() if row.due_on is not None and row.due_on <= tomorrow),
            "finished_total": sum(1 for row in rows.values() if row.due_on is None),
            "words_in_list": len(self.order),
        }
