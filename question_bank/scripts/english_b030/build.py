"""Write the English b030 practice extension and check it.

Adds eb-b016..b030, eg-b013..b030, eo-b014..b030 and ev-b019..b030 as draft questions,
passages and ready-for-review batches, updates the four bank manifests and retitles the
generic "Case one" items in ex-b038/b039 (retitle_ex.py). Run from the
repository root:

    PYTHONPATH=question_bank/src python question_bank/scripts/english_b030/build.py
    PYTHONPATH=question_bank/src python question_bank/scripts/english_b030/build.py --check

--check builds everything in memory, runs the content checks and reports the overlap numbers
without writing. The records are draft and need English and editorial review.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import checks  # noqa: E402
import content_eb  # noqa: E402
import content_eg  # noqa: E402
import content_eo  # noqa: E402
import content_ev  # noqa: E402
import retitle_ex  # noqa: E402
from lib import ENGLISH, batch, build_banked, build_choice, build_open, write_json  # noqa: E402

EG_FIRST_BATCH = 13
EO_FIRST_BATCH = 14
EB_FIRST_BATCH = 16
EV_FIRST_BATCH = 19
LAST_BATCH = 30


def build_passage_bank(specs, builder, prefix, bank, module, first):
    questions, passages, batches = {}, {}, {}
    if first + len(specs) - 1 != LAST_BATCH:
        raise ValueError(f"{prefix}: {len(specs)} passages do not reach b{LAST_BATCH:03d}")
    for offset, spec in enumerate(specs):
        question, passage = builder(spec)
        questions[question["stable_key"]] = question
        passages[passage["stable_key"]] = passage
        batch_id = f"english-{prefix}-b{first + offset:03d}"
        batches[batch_id] = batch(batch_id, bank, module, [question["stable_key"]])
    return questions, passages, batches


def build_choice_bank(module, prefix, bank, first, question_type):
    """Each outcome group becomes one 6-question batch followed by one or more 1-question batches."""

    questions, batches = {}, {}
    number = first
    position = 0
    for group in module.GROUPS:
        keys = []
        for index, item in enumerate(group["items"]):
            key = f"{group['key_prefix']}{301 + index if group.get('base') is None else group['base'] + index}"
            pool = "guided_practice" if index < 2 else "independent_practice"
            difficulty = group["difficulty"][0] if index < 2 else group["difficulty"][1]
            questions[key] = build_choice(
                key,
                bank,
                group["outcome"],
                item,
                position=position % 4,
                pool=pool,
                difficulty=difficulty,
                instructions=group["instructions"],
                question_type=question_type,
            )
            position += 1
            keys.append(key)
        sizes = group["batch_sizes"]
        if sum(sizes) != len(keys):
            raise ValueError(f"{group['outcome']}: batch sizes {sizes} do not cover {len(keys)} items")
        start = 0
        for size in sizes:
            batch_id = f"english-{prefix}-b{number:03d}"
            batches[batch_id] = batch(batch_id, bank, module.MODULE, keys[start : start + size])
            start += size
            number += 1
    if number - 1 != LAST_BATCH:
        raise ValueError(f"{prefix}: batches end at b{number - 1:03d}, not b{LAST_BATCH:03d}")
    return questions, batches


def build_all():
    questions, passages, batches = {}, {}, {}
    for specs, builder, prefix, bank, module, first in (
        (content_eb.PASSAGES, build_banked, "eb", "english-eb-v1", "E3", EB_FIRST_BATCH),
        (content_eo.PASSAGES, build_open, "eo", "english-eo-v1", "E4", EO_FIRST_BATCH),
    ):
        q, p, b = build_passage_bank(specs, builder, prefix, bank, module, first)
        questions.update(q)
        passages.update(p)
        batches.update(b)
    for module, prefix, bank, first, question_type in (
        (content_eg, "eg", "english-eg-v1", EG_FIRST_BATCH, "grammar_usage"),
        (content_ev, "ev", "english-ev-v1", EV_FIRST_BATCH, "vocabulary_in_context"),
    ):
        q, b = build_choice_bank(module, prefix, bank, first, question_type)
        questions.update(q)
        batches.update(b)
    return questions, passages, batches


def updated_manifests(questions):
    """Recount each touched bank from the files on disk plus the generated questions."""

    manifests = {}
    for bank in ("english-eb-v1", "english-eg-v1", "english-eo-v1", "english-ev-v1"):
        path = ENGLISH / "banks" / f"{bank}.json"
        manifest = json.loads(path.read_text())
        pools: dict[str, int] = {}
        records = {
            data["stable_key"]: data
            for data in (json.loads(p.read_text()) for p in (ENGLISH / "questions").glob("*.json"))
            if data["bank_key"] == bank
        }
        records.update({key: q for key, q in questions.items() if q["bank_key"] == bank})
        for record in records.values():
            pools[record["exposure_pool"]] = pools.get(record["exposure_pool"], 0) + 1
        manifest["expected_question_count"] = len(records)
        manifest["pool_distribution"] = {
            **{pool: pools[pool] for pool in manifest["pool_distribution"] if pool in pools},
            **{pool: count for pool, count in pools.items() if pool not in manifest["pool_distribution"]},
        }
        manifests[path] = manifest
    return manifests


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", action="store_true", help="check and report without writing")
    args = parser.parse_args(argv)
    questions, passages, batches = build_all()
    problems, report = checks.run(questions, passages)
    print(report)
    if problems:
        print("\n".join(f"PROBLEM: {problem}" for problem in problems))
        raise SystemExit(1)
    if args.check:
        return
    for key, question in questions.items():
        write_json(ENGLISH / "questions" / f"{key}.json", question)
    for key, passage in passages.items():
        write_json(ENGLISH / "passages" / f"{key}.json", passage)
    for batch_id, manifest in batches.items():
        write_json(ENGLISH / "authoring/batches" / f"{batch_id}.json", manifest)
    for path, manifest in updated_manifests(questions).items():
        write_json(path, manifest)
    print(
        f"Wrote {len(questions)} questions, {len(passages)} passages and {len(batches)} batches."
    )
    for line in retitle_ex.retitle():
        print(f"Retitled {line}")


if __name__ == "__main__":
    main()
