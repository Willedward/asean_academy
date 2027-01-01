"""Regenerate the mixed-island editions and the four draft Sec 3-entry maths mock papers.

Deterministic: the same bank always gives the same files. Run from the repository root:

    uv run --project question_bank python question_bank/scripts/build_maths_mocks.py
    uv run --project question_bank python question_bank/scripts/build_maths_mocks.py --check

Rules (William, 9 and 15 December 2026):
- Each paper: 120 minutes at 1 min 30 s per mark, so exactly 80 marks; 40 from Secondary 1, 40 from
  Secondary 2. Marks by difficulty field (a question's hardest part) are d3/hard = 50/50, so
  40/40, where hard means difficulty 4 or 5 (William, 20 December 2026). Hard marks come only from
  questions an independent audit confirmed (question_bank_audits/g3_math_verified_hard.json). Prefer multi-part questions. Spread across topics: within
  a paper and level a topic appears at most once, and across papers the least-used topics go first.
- No question appears in two papers. No calculator questions.
- Mock-only questions first: the -mock-b reserve (never in practice) and the mock bucket of the
  mixed partition. One difficulty-3 mixed question per level where the marks allow it; every mixed
  question used is listed in its year's edition as a mock reservation.
- Only when mock-only questions cannot make the marks exactly, as few others as possible per paper:
  first hard topic questions borrowed from checkpoint or adaptive-reserve pools (difficulty 4-5, at
  most two per pool across all papers; each records its pool and stays in it), then lesson-practice
  questions (the challenge questions for difficulty 5).
- Each edition: 8 practice and 6 checkpoint questions from their own partition buckets, practice at
  difficulty 3 or below and exactly one hard checkpoint question. The 25 approved pilot questions
  (pilot_meta.json bank_keys) are preferred, up to half of each set (4 practice, 3 checkpoint).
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
LEVELS = ("secondary_1", "secondary_2")
LEVEL_MARKS = 40
DURATION_SECONDS = 120 * 60
PRACTICE, CHECKPOINT = 8, 6
# Marks per paper: 50% difficulty 3 of 80; the other 50% (40) is hard (4-5).
DIFFICULTY_MARKS = {2: 0, 3: 40}
HARD = (4, 5)
VERIFIED_HARD = ROOT / "backend_resources/question_bank_audits/g3_math_verified_hard.json"
# Where a question comes from, in order of preference. Only RESERVE and MIXED are mock-only.
RESERVE, MIXED, BORROWED, PRACTISED = "reserve", "mixed", "borrowed", "practice"
MOCK_ONLY = {RESERVE, MIXED}
# Most non-mock-only questions a paper may use, tried from 0 upwards.
MAX_OTHERS = 4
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

    reserve = {k for r in catalogue.reports.values() for k in r.mock_reserve_keys}
    review_only = {k for r in catalogue.reports.values() for k in r.review_only_keys}

    def topics_of(q):
        return list(links.get(q.stable_key, {q.topic_code: q.primary_outcome}))

    editions, mixed_mock = {}, {}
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

        editions[edition_path] = (old, practice, checkpoint)
        mixed_mock[level] = [q for q in by_role["mock"] if q.difficulty == 3]

    ordinary = [
        questions[k]
        for k in practice_pool - protected
        if not questions[k].calculator_allowed and k not in review_only
    ]
    candidates = (
        [(questions[k], RESERVE) for k in sorted(reserve) if not questions[k].calculator_allowed]
        + [(q, BORROWED) for level in LEVELS for q in borrowable[level]]
        + [(q, PRACTISED) for q in ordinary]
    )
    papers = []
    topic_use, pool_use = Counter(), Counter()
    for n in range(PAPERS):
        used = {q.stable_key for p in papers for q, _ in p}
        paper = build_paper(n, candidates, mixed_mock, used, topic_use, pool_use, borrowed_from, topics_of)
        for q, source in paper:
            for t in topics_of(q):
                topic_use[q.school_level, t] += 1
                topic_use[q.school_level, t, q.difficulty] += 1
            if source == BORROWED:
                pool_use[borrowed_from[q.stable_key]] += 1
        papers.append(paper)
    if max(pool_use.values(), default=0) > MAX_BORROWED_PER_POOL:
        raise SystemExit(f"A pool lends more than {MAX_BORROWED_PER_POOL} questions")

    built = {}
    for path, (old, practice, checkpoint) in editions.items():
        level = "secondary_1" if "secondary_1" in path.parts else "secondary_2"
        reserved = sorted(
            (q for p in papers for q, s in p if s == MIXED and q.school_level == level),
            key=lambda q: q.stable_key,
        )
        built[path] = old.model_copy(
            update={
                "practice": [item(q, links) for q in practice],
                "checkpoint": [item(q, links) for q in checkpoint],
                "mock": [item(q, links) for q in reserved],
            }
        )

    forms = {}
    for n, paper in enumerate(papers, 1):
        paper.sort(key=lambda x: (x[0].difficulty, x[0].school_level, rank(x[0].stable_key)))
        path = ROOT / MOCK_DIR / f"sec3-entry-{n:02d}.json"
        form = MathsMockForm(
            stable_key=f"maths-sec3-mock-{n:02d}",
            revision=1,
            title=f"Maths mock {n}: Sec 3 entry",
            status=existing_status(path),
            duration_seconds=DURATION_SECONDS,
            instructions=INSTRUCTIONS,
            items=[
                MockItem(
                    key=q.stable_key,
                    revision=q.revision,
                    sha256=content_hash(q),
                    borrowed_from=borrowed_from[q.stable_key] if source == BORROWED else None,
                )
                for q, source in paper
            ],
        )
        forms[path] = form
    return built, forms


def existing_status(path: Path) -> str:
    """Keep a paper's review status on rebuild, so rerunning never un-publishes it. New papers start as drafts."""
    if not path.exists():
        return "draft"
    return MathsMockForm.model_validate_json(path.read_bytes()).status


def subsets(cands, target, taken, others_left, budget, start=0):
    """Yield lists of (question, source) worth exactly target marks, in preference order.

    taken holds the (level, topic) pairs already in the paper; each new question needs fresh ones.
    Non-mock-only sources cost one of others_left. budget caps the search.
    """
    if target == 0:
        yield []
        return
    for i in range(start, len(cands)):
        if budget[0] <= 0:
            return
        q, source, pairs = cands[i]
        cost = source not in MOCK_ONLY
        if q.total_marks > target or pairs & taken or cost > others_left:
            continue
        budget[0] -= 1
        for rest in subsets(cands, target - q.total_marks, taken | pairs, others_left - cost, budget, i + 1):
            yield [(q, source), *rest]


def build_paper(n, candidates, mixed_mock, used, topic_use, pool_use, borrowed_from, topics_of):
    """Exactly 40 marks per level and 40/40 marks at difficulty 3/hard, with the fewest
    questions that are not mock-only."""
    verified = set(json.loads(VERIFIED_HARD.read_text())["keys"])

    def pairs(q):
        return frozenset((q.school_level, t) for t in topics_of(q))

    def order(q, source):
        return (
            source not in MOCK_ONLY,
            sum(topic_use[q.school_level, t] for t in topics_of(q)),
            sum(topic_use[q.school_level, t, q.difficulty] for t in topics_of(q)),
            len(q.parts) == 1,
            # Borrow from the least-used pool, then prefer adaptive reserves over checkpoints.
            pool_use[borrowed_from.get(q.stable_key)] if source == BORROWED else 0,
            source == PRACTISED,
            rank(q.stable_key, salt=str(n)),
        )

    def pool(difficulties, level=None):
        found = [
            (q, s)
            for q, s in candidates
            if q.difficulty in difficulties
            and (q.difficulty not in HARD or q.stable_key in verified)
            and q.stable_key not in used
            and (level is None or q.school_level == level)
            and (s != BORROWED or pool_use[borrowed_from[q.stable_key]] < MAX_BORROWED_PER_POOL)
        ]
        return [(q, s, pairs(q)) for q, s in sorted(found, key=lambda x: order(*x))]

    def ranked(level):
        return sorted((q for q in mixed_mock[level] if q.stable_key not in used),
                      key=lambda q: order(q, MIXED))

    # One mixed question per level if the marks allow it, else one in either level, else none.
    first = ranked("secondary_1")[:4]
    second = ranked("secondary_2")[:4]
    mixed_options = (
        [[a, b] for a in first for b in second] + [[q] for q in first + second] + [[]]
    )
    easy, standard = pool((2,)), pool((3,))
    hard = {level: pool(HARD, level) for level in LEVELS}
    for others in range(MAX_OTHERS + 1):
        for mixed in mixed_options:
            taken = frozenset().union(*(pairs(q) for q in mixed))
            mixed_marks = sum(q.total_marks for q in mixed)
            budget = [20000]
            for top in subsets(easy, DIFFICULTY_MARKS[2], taken, others, budget):
                spent = sum(s not in MOCK_ONLY for _, s in top)
                after_top = taken.union(*(pairs(q) for q, _ in top))
                for mid in subsets(
                    standard, DIFFICULTY_MARKS[3] - mixed_marks, after_top, others - spent, budget
                ):
                    chosen = [(q, MIXED) for q in mixed] + top + mid
                    left = others - sum(s not in MOCK_ONLY for _, s in chosen)
                    marks = Counter()
                    for q, _ in chosen:
                        marks[q.school_level] += q.total_marks
                    rest, ok = [], True
                    for level in LEVELS:
                        now = taken.union(*(pairs(q) for q, _ in chosen + rest))
                        part = next(
                            subsets(hard[level], LEVEL_MARKS - marks[level], now, left, [5000]),
                            None,
                        )
                        if part is None:
                            ok = False
                            break
                        left -= sum(s not in MOCK_ONLY for _, s in part)
                        rest += part
                    if ok:
                        return chosen + rest
    raise SystemExit(f"Paper {n + 1}: no mix of questions makes the marks")


def dump(model) -> str:
    # Only borrowed mock items carry a pool; leave the field out elsewhere.
    return json.dumps(model.model_dump(mode="json", exclude_none=True), indent=2) + "\n"


def summary(catalogue, forms) -> str:
    reserve = {k for r in catalogue.reports.values() for k in r.mock_reserve_keys}
    lines = []
    for path, form in forms.items():
        qs = resolve_form(form, catalogue, published=False)
        marks, diff = Counter(), Counter()
        for q in qs:
            marks[q.school_level] += q.total_marks
            diff[q.difficulty] += q.total_marks
        mixed = sum(is_mixed_key(q.stable_key) for q in qs)
        borrowed = [i.key for i in form.items if i.borrowed_from]
        practised = [
            q.stable_key
            for q in qs
            if q.stable_key not in reserve and not is_mixed_key(q.stable_key)
            and q.stable_key not in borrowed
        ]
        lines.append(
            f"{path.name}: {len(qs)} questions, {sum(marks.values())} marks "
            f"(S1 {marks['secondary_1']}, S2 {marks['secondary_2']}); difficulty marks "
            f"d2 {diff[2]}, d3 {diff[3]}, d4 {diff[4]}, d5 {diff[5]}; mixed {mixed}; "
            f"multi-part {sum(len(q.parts) > 1 for q in qs)}; topics "
            f"S1 {len({q.topic_code for q in qs if q.school_level == 'secondary_1'})}, "
            f"S2 {len({q.topic_code for q in qs if q.school_level == 'secondary_2'})}; "
            f"borrowed {borrowed}; lesson practice {practised}"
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
