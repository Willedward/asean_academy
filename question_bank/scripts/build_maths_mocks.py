"""Regenerate the mixed-island editions and the four draft Sec 3-entry maths mock papers.

Deterministic: the same bank always gives the same files. Run from the repository root:

    uv run --project question_bank python question_bank/scripts/build_maths_mocks.py
    uv run --project question_bank python question_bank/scripts/build_maths_mocks.py --check

Rules (William, 9 December 2026):
- Each paper: 120 minutes at 1 min 30 s per mark, so exactly 80 marks; 40 from Secondary 1, 40 from
  Secondary 2. No difficulty-1 questions. About 25% difficulty 2, 45% difficulty 3, 30% difficulty 4-5.
  At least two mixed questions per level. Prefer multi-part questions. Spread across topics.
- No question appears in two papers. No calculator questions.
- Ordinary questions come only from lesson practice pools (never readiness, checkpoint or adaptive
  reserve pools). Mixed questions come only from the mock bucket of the immutable partition, and every
  one used is listed in its year's edition as a mock reservation.
- Each edition: 8 practice and 6 checkpoint questions from their own partition buckets.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

from question_bank.course_validation import validate_course
from question_bank.maths_mocks import MOCK_DIR, MathsMockForm, MockItem, resolve_form
from question_bank.mixed_islands import MixedEdition, MixedItem, mixed_role
from question_bank.repository import content_hash

ROOT = Path(__file__).resolve().parents[2]
COURSES = ROOT / "backend_resources/courses/g3_math"
BANK = ROOT / "backend_resources/question_bank/g3_math"
METADATA = ROOT / "backend_resources/question_bank_mixed_metadata"

PAPERS = 4
LEVEL_MARKS = 40
DURATION_SECONDS = 120 * 60
PRACTICE, CHECKPOINT = 8, 6
# Per level and paper: two hard mixed (12 marks), one difficulty-3 mixed (6 marks), then ordinary
# questions for the rest of difficulty 3 and all of difficulty 2.
HARD_MIXED, MEDIUM_MIXED = 2, 1
ORDINARY_TARGETS = {3: 12, 2: 10}
INSTRUCTIONS = (
    "120 minutes, 80 marks: about 1 minute 30 seconds per mark. Half the marks are Secondary 1 "
    "and half are Secondary 2. Work on paper and enter your final answer for every part. No "
    "calculator, hints or tutor. You can skip questions and come back to them. The timer keeps "
    "running if you leave. Only final answers are marked. Some ordinary practice questions may "
    "appear again; the mixed questions are kept for mocks. This practice format follows past "
    "candidates’ reports."
)


def is_mixed_key(key: str) -> bool:
    return 801 <= int(key.rsplit("-", 1)[1]) <= 899


def rank(key: str, salt: str = "") -> str:
    return hashlib.sha256(f"{salt}{key}".encode()).hexdigest()


class Catalogue:
    """The minimum of CourseCatalogue that resolve_form needs, without the API package."""

    def __init__(self):
        self.reports = {}
        for path in sorted(COURSES.glob("**/v1/course.json")):
            report = validate_course(path.parent, BANK)
            if not report.valid:
                raise SystemExit(f"Course source is invalid: {path.parent}")
            self.reports[report.course.stable_key] = report


def mixed_topics() -> dict[str, dict[str, str]]:
    links = {}
    for path in sorted(METADATA.glob("*.json")):
        for key, entry in json.loads(path.read_text())["questions"].items():
            links[key] = dict(zip(entry["topics"], entry["outcomes"], strict=True))
    return links


def pick_diverse(candidates, count, topics_of, preferred=()):
    """Keep still-valid earlier picks, then add the item whose topics are least covered so far."""
    chosen = [q for q in candidates if q.stable_key in preferred][:count]
    used = Counter(t for q in chosen for t in topics_of(q))
    rest = sorted((q for q in candidates if q not in chosen), key=lambda q: rank(q.stable_key))
    while len(chosen) < count and rest:
        best = min(rest, key=lambda q: (sum(used[t] for t in topics_of(q)), rank(q.stable_key)))
        rest.remove(best)
        chosen.append(best)
        used.update(topics_of(best))
    if len(chosen) < count:
        raise SystemExit(f"Only {len(chosen)} of {count} questions are available")
    return chosen


def item(q, links):
    return MixedItem(
        key=q.stable_key, revision=q.revision, sha256=content_hash(q), outcomes=links[q.stable_key]
    )


def build(catalogue):
    questions = {
        q.stable_key: q
        for r in catalogue.reports.values()
        for b in r.bank_reports.values()
        for q in b.questions
    }
    links = mixed_topics()
    protected, practice_pool = set(), set()
    for report in catalogue.reports.values():
        for pool in report.pools.pools:
            keys = {i.question_key for i in pool.items}
            (practice_pool if pool.type == "lesson_practice" else protected).update(keys)

    def topics_of(q):
        return list(links.get(q.stable_key, {q.topic_code: q.primary_outcome}))

    editions, papers = {}, [[] for _ in range(PAPERS)]
    for year in (1, 2):
        level = f"secondary_{year}"
        report = catalogue.reports[f"g3-sec{year}-math"]
        edition_path = next(COURSES.glob(f"{level}/*/v1/mixed/edition.json"))
        old = MixedEdition.model_validate_json(edition_path.read_bytes())
        mixed = sorted(
            # The 25 pilot questions have no recorded outcome links yet, and links are never guessed.
            (
                questions[k]
                for k in report.review_only_keys
                if k in links and not questions[k].calculator_allowed
            ),
            key=lambda q: rank(q.stable_key),
        )
        by_role = {
            role: [q for q in mixed if mixed_role(q.stable_key) == role]
            for role in ("practice", "checkpoint", "mock")
        }
        practice = pick_diverse(
            [q for q in by_role["practice"] if q.difficulty <= 3],
            PRACTICE,
            topics_of,
            {i.key for i in old.practice},
        )
        practice.sort(key=lambda q: (q.difficulty, rank(q.stable_key)))
        hard_checkpoint = [q for q in by_role["checkpoint"] if q.difficulty >= 4][:1]
        checkpoint = hard_checkpoint + pick_diverse(
            [q for q in by_role["checkpoint"] if q not in hard_checkpoint],
            CHECKPOINT - len(hard_checkpoint),
            topics_of,
            {i.key for i in old.checkpoint},
        )
        checkpoint.sort(key=lambda q: (q.difficulty, rank(q.stable_key)))

        # Mixed questions for the papers, dealt so each paper gets different topics.
        hard = [q for q in by_role["mock"] if q.difficulty >= 4]
        medium = [q for q in by_role["mock"] if q.difficulty == 3]
        if len(hard) < PAPERS * HARD_MIXED or len(medium) < PAPERS * MEDIUM_MIXED:
            raise SystemExit(f"{level}: not enough mock-reserved mixed questions")
        paper_items = [[] for _ in range(PAPERS)]
        for pool, per_paper in ((hard, HARD_MIXED), (medium, MEDIUM_MIXED)):
            pool = list(pool)
            for _ in range(per_paper):
                for n in range(PAPERS):
                    seen = Counter(t for q in paper_items[n] for t in topics_of(q))
                    best = min(
                        pool,
                        key=lambda q: (sum(seen[t] for t in topics_of(q)), rank(q.stable_key)),
                    )
                    pool.remove(best)
                    paper_items[n].append(best)
        reserved = sorted((q for p in paper_items for q in p), key=lambda q: q.stable_key)

        ordinary = [
            questions[k]
            for k in practice_pool - protected
            if questions[k].school_level == level
            and not questions[k].calculator_allowed
            and k not in report.review_only_keys
        ]
        global_use = Counter()
        for n in range(PAPERS):
            chosen = paper_items[n]
            for difficulty, target in ORDINARY_TARGETS.items():
                pool = [
                    q
                    for q in ordinary
                    if q.difficulty == difficulty and all(q not in p for p in papers)
                ]
                remaining = target
                while remaining:
                    seen = Counter(t for q in chosen for t in topics_of(q))
                    fits = [
                        q
                        for q in pool
                        if q.total_marks <= remaining
                        and (
                            q.total_marks == remaining
                            or any(
                                o.total_marks <= remaining - q.total_marks
                                for o in pool
                                if o is not q
                            )
                        )
                    ]
                    if not fits:
                        raise SystemExit(f"{level} paper {n + 1}: cannot reach {target} marks")
                    best = min(
                        fits,
                        key=lambda q: (
                            seen[q.topic_code],
                            global_use[q.topic_code],
                            len(q.parts) == 1,
                            # Leave room for at least one more multi-part question.
                            q.total_marks > max(2, remaining // 2),
                            rank(q.stable_key),
                        ),
                    )
                    pool.remove(best)
                    chosen.append(best)
                    global_use[best.topic_code] += 1
                    remaining -= best.total_marks
            papers[n].extend(chosen)

        editions[edition_path] = old.model_copy(
            update={
                "practice": [item(q, links) for q in practice],
                "checkpoint": [item(q, links) for q in checkpoint],
                "mock": [item(q, links) for q in reserved],
            }
        )

    forms = {}
    for n, chosen in enumerate(papers, 1):
        chosen.sort(key=lambda q: (q.difficulty, q.school_level, rank(q.stable_key)))
        form = MathsMockForm(
            stable_key=f"maths-sec3-mock-{n:02d}",
            revision=1,
            title=f"Maths mock {n}: Sec 3 entry",
            status="draft",
            duration_seconds=DURATION_SECONDS,
            instructions=INSTRUCTIONS,
            items=[
                MockItem(key=q.stable_key, revision=q.revision, sha256=content_hash(q))
                for q in chosen
            ],
        )
        forms[ROOT / MOCK_DIR / f"sec3-entry-{n:02d}.json"] = form
    return editions, forms


def dump(model) -> str:
    return json.dumps(model.model_dump(mode="json"), indent=2) + "\n"


def summary(catalogue, forms) -> str:
    lines = []
    for path, form in forms.items():
        qs = resolve_form(form, catalogue, published=False)
        marks = Counter()
        for q in qs:
            marks[q.school_level] += q.total_marks
        diff = Counter()
        for q in qs:
            diff["4-5" if q.difficulty >= 4 else str(q.difficulty)] += q.total_marks
        mixed = sum(is_mixed_key(q.stable_key) for q in qs)
        lines.append(
            f"{path.name}: {len(qs)} questions, {sum(marks.values())} marks "
            f"(S1 {marks['secondary_1']}, S2 {marks['secondary_2']}); difficulty marks "
            f"d2 {diff['2']}, d3 {diff['3']}, d4-5 {diff['4-5']}; mixed {mixed}; "
            f"multi-part {sum(len(q.parts) > 1 for q in qs)}"
        )
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", action="store_true", help="fail if any file would change")
    args = parser.parse_args()
    catalogue = Catalogue()
    editions, forms = build(catalogue)
    outputs = {path: dump(model) for path, model in {**editions, **forms}.items()}
    stale = [p for p, text in outputs.items() if not p.exists() or p.read_text() != text]
    extra = sorted(set((ROOT / MOCK_DIR).glob("*.json")) - set(forms))
    if args.check:
        for path in stale + extra:
            print(f"Out of date: {path.relative_to(ROOT)}")
        return 1 if stale or extra else 0
    for path in extra:
        path.unlink()
    (ROOT / MOCK_DIR).mkdir(exist_ok=True)
    for path, text in outputs.items():
        path.write_text(text)
    print(summary(catalogue, forms))
    return 0


if __name__ == "__main__":
    sys.exit(main())
