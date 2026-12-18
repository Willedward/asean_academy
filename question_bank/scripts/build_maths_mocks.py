"""Regenerate the mixed-island editions and the four draft Sec 3-entry maths mock papers.

Deterministic: the same bank always gives the same files. Run from the repository root:

    uv run --project question_bank python question_bank/scripts/build_maths_mocks.py
    uv run --project question_bank python question_bank/scripts/build_maths_mocks.py --check

Rules (William, 9 December 2026):
- Each paper: 120 minutes at 1 min 30 s per mark, so exactly 80 marks; 40 from Secondary 1, 40 from
  Secondary 2. No difficulty-1 questions. About 25% difficulty 2, 45% difficulty 3, 30% difficulty 4-5.
  At least two mixed questions per level. Prefer multi-part questions. Spread across topics.
- No question appears in two papers. No calculator questions.
- Ordinary questions come only from lesson practice pools. Mixed questions come only from the mock
  bucket of the immutable partition, and every one used is listed in its year's edition as a mock
  reservation.
- Hard marks (difficulty 4-5) are about half hard mixed questions and half borrowed hard topic
  questions: per level and paper, one hard mixed question and 6 marks borrowed. Borrowed questions
  are difficulty 4-5 and come only from checkpoint or adaptive-reserve topic pools (never readiness,
  diagnostic or mixed pools), at most two per pool across all papers, spread across topics. Each
  borrowed item records its pool and stays in it.
- Each edition: 8 practice and 6 checkpoint questions from their own partition buckets, practice at
  difficulty 3 or below and exactly one hard checkpoint question. The 25 approved pilot questions
  (pilot_meta.json bank_keys) are preferred, up to half of each set (4 practice, 3 checkpoint).
  Pilots already in a mock paper stay there.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

from question_bank.course_validation import validate_course
from question_bank.maths_mocks import (
    MAX_BORROWED_PER_POOL,
    MOCK_DIR,
    MathsMockForm,
    MockItem,
    is_borrowable_pool,
    is_borrowable_question,
    resolve_form,
)
from question_bank.mixed_islands import MixedEdition, MixedItem, mixed_role
from question_bank.repository import content_hash

ROOT = Path(__file__).resolve().parents[2]
COURSES = ROOT / "backend_resources/courses/g3_math"
BANK = ROOT / "backend_resources/question_bank/g3_math"
METADATA = ROOT / "backend_resources/question_bank_mixed_metadata"
PILOT_META = ROOT / "backend_resources/question_bank_pilots/g3_math_multipart_2026_12/pilot_meta.json"

PAPERS = 4
LEVEL_MARKS = 40
DURATION_SECONDS = 120 * 60
PRACTICE, CHECKPOINT = 8, 6
# Per level and paper: one hard mixed question plus borrowed hard questions for the rest of the hard
# marks, two difficulty-3 mixed questions, then ordinary questions for the rest of difficulty 3 and
# all of difficulty 2.
HARD_MIXED, MEDIUM_MIXED = 1, 2
# Marks per level and paper at difficulty 4-5, 3 and 2 (24, 36 and 20 per paper).
HARD_MARKS, MEDIUM_MARKS, EASY_MARKS = 12, 18, 10
INSTRUCTIONS = (
    "120 minutes, 80 marks: about 1 minute 30 seconds per mark. Half the marks are Secondary 1 "
    "and half are Secondary 2. Work on paper and enter your final answer for every part. No "
    "calculator, hints or tutor. You can skip questions and come back to them. The timer keeps "
    "running if you leave. Only final answers are marked. This practice format follows past "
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


def pick_diverse(tiers, count, topics_of, chosen=()):
    """Fill up to count from each (candidates, cap) tier in turn, least-covered topics first.

    A tier's cap is the total size the selection may reach while drawing from it.
    """
    chosen = list(chosen)
    used = Counter(t for q in chosen for t in topics_of(q))
    for candidates, cap in tiers:
        rest = sorted((q for q in candidates if q not in chosen), key=lambda q: rank(q.stable_key))
        while len(chosen) < min(count, cap) and rest:
            best = min(rest, key=lambda q: (sum(used[t] for t in topics_of(q)), rank(q.stable_key)))
            rest.remove(best)
            chosen.append(best)
            used.update(topics_of(best))
    if len(chosen) < count:
        raise SystemExit(f"Only {len(chosen)} of {count} questions are available")
    return chosen


def fill(
    pool,
    target,
    chosen,
    topics_of,
    global_use,
    preference,
    label,
    first=lambda q: (),
    allowed=lambda q: True,
    on_pick=lambda q: None,
):
    """Add questions from pool to chosen until exactly target marks, least-covered topics first."""
    added, remaining = [], target
    while remaining:
        seen = Counter(t for q in chosen for t in topics_of(q))
        fits = [
            q
            for q in pool
            if allowed(q)
            and q.total_marks <= remaining
            and (
                q.total_marks == remaining
                or any(o.total_marks <= remaining - q.total_marks for o in pool if o is not q)
            )
        ]
        if not fits:
            raise SystemExit(f"{label}: cannot reach {target} marks")
        best = min(
            fits,
            key=lambda q: (
                *first(q),
                seen[q.topic_code],
                # Multi-part before topic balance across papers: since the December 2026
                # re-rating most borrowed hard questions are single-part.
                len(q.parts) == 1,
                global_use[q.topic_code],
                *preference(q),
                # Leave room for at least one more multi-part question.
                q.total_marks > max(2, remaining // 2),
                rank(q.stable_key),
            ),
        )
        pool.remove(best)
        chosen.append(best)
        added.append(best)
        on_pick(best)
        global_use[best.topic_code] += 1
        remaining -= best.total_marks
    return added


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
    pilots = set(json.loads(PILOT_META.read_text())["bank_keys"].values())
    protected, practice_pool = set(), set()
    borrowed_from, borrowable = {}, {"secondary_1": [], "secondary_2": []}
    for course_key, report in catalogue.reports.items():
        for pool in report.pools.pools:
            keys = {i.question_key for i in pool.items}
            (practice_pool if pool.type == "lesson_practice" else protected).update(keys)
            if not is_borrowable_pool(pool):
                continue
            for key in sorted(keys):
                q = questions[key]
                if is_borrowable_question(q) and key not in report.review_only_keys:
                    borrowed_from[key] = f"{course_key}/{pool.stable_key}"
                    borrowable[q.school_level].append(q)

    def topics_of(q):
        return list(links.get(q.stable_key, {q.topic_code: q.primary_outcome}))

    editions, papers = {}, [[] for _ in range(PAPERS)]
    for year in (1, 2):
        level = f"secondary_{year}"
        report = catalogue.reports[f"g3-sec{year}-math"]
        edition_path = next(COURSES.glob(f"{level}/*/v1/mixed/edition.json"))
        old = MixedEdition.model_validate_json(edition_path.read_bytes())
        mixed = sorted(
            # Only questions with recorded outcome links; links are never guessed.
            (
                questions[k]
                for k in report.review_only_keys
                if k in links and not questions[k].calculator_allowed
            ),
            key=lambda q: rank(q.stable_key),
        )
        by_role = {
            role: [q for q in mixed if mixed_role(q.stable_key, q.difficulty) == role]
            for role in ("practice", "checkpoint", "mock")
        }
        # Approved pilot questions first, up to about half of each set; then earlier picks that are
        # still valid, for stability; then the least-covered topics.
        pilot = [q for q in mixed if q.stable_key in pilots]
        easy = [q for q in by_role["practice"] if q.difficulty <= 3]
        practice = pick_diverse(
            [
                ([q for q in easy if q in pilot], PRACTICE // 2),
                ([q for q in easy if q.stable_key in {i.key for i in old.practice}], PRACTICE),
                (easy, PRACTICE),
            ],
            PRACTICE,
            topics_of,
        )
        practice.sort(key=lambda q: (q.difficulty, rank(q.stable_key)))
        # One hard question per checkpoint where the bucket has one, a pilot one if possible.
        hard_checkpoint = sorted(
            (q for q in by_role["checkpoint"] if q.difficulty >= 4),
            key=lambda q: (q not in pilot, rank(q.stable_key)),
        )[:1]
        rest = [q for q in by_role["checkpoint"] if q.difficulty <= 3]
        checkpoint = pick_diverse(
            [
                ([q for q in rest if q in pilot], CHECKPOINT // 2),
                ([q for q in rest if q.stable_key in {i.key for i in old.checkpoint}], CHECKPOINT),
                (rest, CHECKPOINT),
            ],
            CHECKPOINT,
            topics_of,
            chosen=hard_checkpoint,
        )
        checkpoint.sort(key=lambda q: (q.difficulty, rank(q.stable_key)))

        # Mixed questions for the papers, dealt so each paper gets different topics.
        hard = [q for q in by_role["mock"] if q.difficulty >= 4]
        medium = [q for q in by_role["mock"] if q.difficulty == 3]
        # After the December 2026 re-rating few mixed questions are really difficulty 4-5. A level
        # without one per paper uses none, and borrowed hard topic questions fill the hard marks.
        hard_per_paper = HARD_MIXED if len(hard) >= PAPERS * HARD_MIXED else 0
        if len(medium) < PAPERS * MEDIUM_MIXED:
            raise SystemExit(f"{level}: not enough mock-reserved mixed questions")
        paper_items = [[] for _ in range(PAPERS)]
        for pool, per_paper in ((hard, hard_per_paper), (medium, MEDIUM_MIXED)):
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
        global_use, pool_use, borrowed_topics = Counter(), Counter(), Counter()
        for n in range(PAPERS):
            chosen = paper_items[n]
            # Borrowed hard topic questions first, so the ordinary ones fill the other topics.
            candidates = [
                q
                for q in borrowable[level]
                if all(q not in p for p in papers)
                and pool_use[borrowed_from[q.stable_key]] < MAX_BORROWED_PER_POOL
            ]
            hard_mixed = sum(q.total_marks for q in chosen if q.difficulty >= 4)
            medium_mixed = sum(q.total_marks for q in chosen if q.difficulty == 3)
            def lend(q, pool_use=pool_use, borrowed_topics=borrowed_topics):
                pool_use[borrowed_from[q.stable_key]] += 1
                borrowed_topics[q.topic_code] += 1

            fill(
                candidates,
                HARD_MARKS - hard_mixed,
                chosen,
                topics_of,
                global_use,
                # Spread across pools, and prefer adaptive reserves over checkpoints.
                lambda q, pool_use=pool_use: (
                    pool_use[borrowed_from[q.stable_key]],
                    "unit-checkpoint" in borrowed_from[q.stable_key],
                ),
                f"{level} paper {n + 1} borrowed",
                # Prefer multi-part (most set-aside hard questions are single-part), then borrow
                # from a new topic each time.
                first=lambda q, used=borrowed_topics: (len(q.parts) == 1, used[q.topic_code]),
                # Count each loan as it is made, so one paper cannot overdraw a pool.
                allowed=lambda q, pool_use=pool_use: (
                    pool_use[borrowed_from[q.stable_key]] < MAX_BORROWED_PER_POOL
                ),
                on_pick=lend,
            )
            for difficulty, target in ((3, MEDIUM_MARKS - medium_mixed), (2, EASY_MARKS)):
                pool = [
                    q
                    for q in ordinary
                    if q.difficulty == difficulty and all(q not in p for p in papers)
                ]
                fill(pool, target, chosen, topics_of, global_use, lambda q: (), f"{level} paper {n + 1}")
            papers[n].extend(chosen)
        if max(pool_use.values(), default=0) > MAX_BORROWED_PER_POOL:
            raise SystemExit(f"{level}: a pool lends more than {MAX_BORROWED_PER_POOL} questions")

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
                MockItem(
                    key=q.stable_key,
                    revision=q.revision,
                    sha256=content_hash(q),
                    borrowed_from=borrowed_from.get(q.stable_key),
                )
                for q in chosen
            ],
        )
        forms[ROOT / MOCK_DIR / f"sec3-entry-{n:02d}.json"] = form
    return editions, forms


def dump(model) -> str:
    # Only borrowed mock items carry a pool; leave the field out elsewhere.
    return json.dumps(model.model_dump(mode="json", exclude_none=True), indent=2) + "\n"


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
        borrowed = [i.borrowed_from.split("/")[1] for i in form.items if i.borrowed_from]
        lines.append(
            f"{path.name}: {len(qs)} questions, {sum(marks.values())} marks "
            f"(S1 {marks['secondary_1']}, S2 {marks['secondary_2']}); difficulty marks "
            f"d2 {diff['2']}, d3 {diff['3']}, d4-5 {diff['4-5']}; mixed {mixed}; "
            f"multi-part {sum(len(q.parts) > 1 for q in qs)}; borrowed {len(borrowed)} "
            f"({', '.join(borrowed)})"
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
