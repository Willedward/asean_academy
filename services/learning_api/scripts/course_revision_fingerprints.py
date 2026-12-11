"""Catch course content changes that forgot to bump the revision.

A hosted import refuses to overwrite an existing course or lesson revision with
different content ("increment revision instead of overwriting it"), and the
review deploy then fails quietly. This records a fingerprint per
(course or lesson, revision) in a committed lock file and fails when the same
revision now has a different fingerprint.

    uv run python scripts/course_revision_fingerprints.py           # check
    uv run python scripts/course_revision_fingerprints.py --update  # after bumping revisions

Both mixed-island settings are fingerprinted, because the review site imports
with mixed islands on and production with them off.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
LOCK_PATH = REPOSITORY_ROOT / "backend_resources/courses/revision-fingerprints.json"


def current_fingerprints() -> dict[str, str]:
    from question_bank.course_repository import course_content_hash, lesson_content_hash

    from learning_api.course_catalogue import CourseCatalogue

    found: dict[str, str] = {}
    for mixed in (False, True):
        catalogue = CourseCatalogue(REPOSITORY_ROOT, allow_drafts=True, mixed_islands_enabled=mixed)
        for report in catalogue.reports.values():
            course = report.course
            found[f"course:{course.stable_key}@{course.revision}"] = course_content_hash(
                course, report.lessons, report.pools
            )
            for lesson in report.lessons:
                key = f"lesson:{course.stable_key}/{lesson.stable_key}@{lesson.revision}"
                found[key] = lesson_content_hash(lesson)
    return found


def conflicts(locked: dict[str, str], found: dict[str, str]) -> list[str]:
    return sorted(key for key, value in found.items() if key in locked and locked[key] != value)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--update", action="store_true", help="Record new revisions in the lock file")
    args = parser.parse_args(argv)
    locked = json.loads(LOCK_PATH.read_text()) if LOCK_PATH.exists() else {}
    found = current_fingerprints()
    changed = conflicts(locked, found)
    if changed:
        print("Content changed without a new revision. Bump these revisions:")
        for key in changed:
            print(f"  {key}")
        return 1
    new = sorted(set(found) - set(locked))
    if args.update:
        LOCK_PATH.write_text(json.dumps({**locked, **found}, indent=1, sort_keys=True) + "\n")
        print(f"Recorded {len(new)} new revision fingerprints.")
    elif new:
        print(f"{len(new)} new revisions are not recorded yet; run with --update and commit the lock file.")
        return 1
    else:
        print("Course and lesson revisions match their recorded fingerprints.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
