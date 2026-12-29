"""Mark requested content as published in the source files.

Reads the review site's database and never writes to it. Only content with both current approvals
and a publication request changes. If the result would not pass the release checks, every file is
put back. Commit the result through a pull request; learners see nothing until it is deployed.
"""

from __future__ import annotations

import argparse
import getpass
import hashlib
import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from learning_api.admin_repository import BetaOperationsError
from learning_api.content_review import (
    _serialize_item,
    _snapshot,
    _subject_dimension,
    catalogue_review_items,
    verify_release_workflow,
)
from learning_api.course_catalogue import CatalogueError, CourseCatalogue

ROOT = Path(__file__).resolve().parents[3]
REVIEWER = "NextScholar content review"
MATHS, COURSES = "backend_resources/question_bank/g3_math", "backend_resources/courses/g3_math"
ENGLISH, GAT = "backend_resources/english/v1", "backend_resources/gat/bank"
FOLDERS = {
    "maths_mock": f"{COURSES}/mocks/*.json",
    "mixed_island": f"{COURSES}/*/*/v*/mixed/edition.json",
    "question": f"{MATHS}/*/*/v*/questions/*.json",
    "lesson": f"{COURSES}/*/*/v*/lessons/*.json",
    "course": f"{COURSES}/*/*/v*/course.json",
    "english_lesson": f"{ENGLISH}/lessons/*.json",
    "english_question": f"{ENGLISH}/questions/*.json",
    "english_passage": f"{ENGLISH}/passages/*.json",
    "english_checkpoint_form": f"{ENGLISH}/forms/*.json",
    "english_assessment_form": f"{ENGLISH}/forms/*.json",
    "english_essay_rubric": f"{ENGLISH}/rubrics/*.json",
    "english_essay_prompt": f"{ENGLISH}/prompts/*.json",
    "gat_question": f"{GAT}/questions/*.json",
}


class Files:
    """Edits that can all be undone."""

    def __init__(self, root: Path):
        self.root, self.before = root, {}

    def write(self, path: Path, text: str) -> None:
        old = path.read_text(encoding="utf-8")
        if text != old:
            self.before.setdefault(path, old)
            path.write_text(text, encoding="utf-8")

    def restore(self) -> None:
        for path, text in self.before.items():
            path.write_text(text, encoding="utf-8")

    def publish(self, path: Path, approval: dict | None = None) -> None:
        text = path.read_text(encoding="utf-8")
        new = re.sub(r'^(  "status": )"[a-z]+"', r'\1"published"', text, count=1, flags=re.M)
        if approval and '"reviewed_at": null' in new and '"reviewed_by": null' in new:
            for key, value in approval.items():
                new = re.sub(rf'"{key}": null', lambda _, k=key, v=value: f'"{k}": {json.dumps(v)}', new, count=1)
        data = json.loads(new)
        provenance = data.get("provenance")
        missing = approval and isinstance(provenance, dict) and not provenance.get("reviewed_at")
        if data["status"] != "published" or missing:
            data["status"] = "published"
            if missing:
                provenance.update(approval)
            new = json.dumps(data, indent=2, ensure_ascii=text.isascii()) + "\n"
        self.write(path, new)


def _index(root: Path, kind: str) -> dict[tuple[str, int], Path]:
    found = {}
    paths = list(root.glob(FOLDERS[kind]))
    if kind == "lesson":
        paths.extend(root.glob(f"{COURSES}/*/*/v*/mixed/*-lesson-01.json"))
    for path in paths:
        data = json.loads(path.read_text(encoding="utf-8"))
        found[(data.get("stable_key") or data["form_key"], data["revision"])] = path
    return found


def _publish_groups(files: Files) -> None:
    """Files that only group others become published once everything in them is."""
    root = files.root

    def status(path: Path) -> str:
        return json.loads(path.read_text(encoding="utf-8"))["status"]

    def complete(pattern: str) -> bool:
        statuses = [status(path) for path in root.glob(pattern)]
        return bool(statuses) and set(statuses) <= {"published", "retired"}

    for blueprint in root.glob(f"{MATHS}/*/*/v*/blueprint.json"):
        if complete(f"{blueprint.parent.relative_to(root)}/questions/*.json"):
            files.publish(blueprint)
    if complete(f"{MATHS}/*/*/v2/questions/*.json"):
        for plan in root.glob("backend_resources/diagnostics/g3_math/*/v*/plan.json"):
            files.publish(plan)
    if all(complete(f"{ENGLISH}/{part}/*.json") for part in ("questions", "passages")):
        for bank in root.glob(f"{ENGLISH}/banks/*.json"):
            files.publish(bank)
        if all(complete(f"{ENGLISH}/{part}/*.json") for part in ("lessons", "forms")):
            files.publish(root / ENGLISH / "catalogue.json")


def _refresh_source_references(files: Files) -> None:
    """Batch manifests record a checksum of each source file; keep the ones that matched in step."""
    changed = {
        hashlib.sha256(old.encode("utf-8")).hexdigest(): hashlib.sha256(path.read_bytes()).hexdigest()
        for path, old in list(files.before.items())
    }
    for path in (files.root / "backend_resources").rglob("*.json"):
        text = path.read_text(encoding="utf-8")
        if '"source_references"' not in text:
            continue
        new = text
        for old_sum, new_sum in changed.items():
            new = new.replace(f'"sha256": "{old_sum}"', f'"sha256": "{new_sum}"')
        files.write(path, new)


def publish_requested(connection, root: Path) -> dict[str, int]:
    """Edit the files, or raise ValueError with every file unchanged."""
    reviews, lifecycle = _snapshot(connection)
    catalogue = CourseCatalogue(root, allow_drafts=True)
    items = catalogue_review_items(catalogue)
    chosen = [
        item for item in items
        if _serialize_item(item, reviews, lifecycle)["review_state"] == "publication_requested"
    ]
    sets = {item.stable_key for item in chosen if item.kind == "gat_set"}
    chosen += [item for item in items if item.kind == "gat_question" and item.batch_id in sets]
    if not chosen:
        return {}
    files, indexes = Files(root), {}
    try:
        for item in chosen:
            if item.kind == "gat_set":
                continue
            if item.kind not in indexes:
                indexes[item.kind] = _index(root, item.kind)
            base = (item.kind, item.stable_key, item.fingerprint)
            academic, editorial = reviews[(*base, _subject_dimension(item.kind))], reviews[(*base, "editorial")]
            files.publish(
                indexes[item.kind][(item.stable_key, item.revision)],
                None if item.kind == "gat_question" else {
                    "reviewed_at": max(academic["created_at"], editorial["created_at"]).isoformat(),
                    "reviewed_by": REVIEWER,
                    "review_notes": "Subject and editorial approvals are recorded in Content review.",
                },
            )
        if sets:
            path = root / GAT / "catalogue.json"
            text = path.read_text(encoding="utf-8")
            bank = json.loads(text)
            for item_set in bank["sets"]:
                if item_set["stable_key"] in sets:
                    item_set["status"] = "published"
            files.write(path, json.dumps(bank, indent=2, ensure_ascii=text.isascii()) + "\n")
        _publish_groups(files)
        _refresh_source_references(files)
        # The same checks a deploy runs, on the edited files.
        edited = CourseCatalogue(root, allow_drafts=True)
        verify_release_workflow(
            connection, edited,
            items=[item for item in catalogue_review_items(edited) if item.source_status == "published"],
        )
    except (BetaOperationsError, CatalogueError, KeyError, ValueError) as exc:
        files.restore()
        raise ValueError(f"Nothing was changed. {exc}") from None
    except BaseException:
        files.restore()
        raise
    return dict(sorted(Counter(item.kind for item in chosen).items()))


def main() -> None:
    argparse.ArgumentParser(description=__doc__).parse_args()
    url = os.getenv("ASEAN_ACADEMY_DATABASE_URL", "").strip() or getpass.getpass(
        "Paste the review database address, then press Enter (it stays hidden): "
    ).strip()
    try:
        with psycopg.connect(
            url, connect_timeout=20, prepare_threshold=None, row_factory=dict_row
        ) as connection:
            connection.execute("set transaction read only")
            result = publish_requested(connection, ROOT)
    except psycopg.Error as exc:
        raise SystemExit(f"Could not read the database ({type(exc).__name__}). Nothing was changed.") from None
    except ValueError as exc:
        raise SystemExit(str(exc)) from None
    if not result:
        sys.exit("No content has both approvals and a publication request. Nothing was changed.")
    print("Marked as published:", ", ".join(f"{count} {kind}" for kind, count in result.items()))


if __name__ == "__main__":
    main()
