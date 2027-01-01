"""Fail when a pull request changes content that is already published.

A deploy only accepts published items whose exact fingerprint was approved in the
hosted database. Changing a published item without setting it back to draft makes
the deploy fail and takes the API down, so this catches it before merging.

It also fails when a question or lesson file changes without a higher revision:
the hosted import refuses to overwrite an existing revision with different content
("increment revision instead of overwriting it"), which fails the deploy too.

Usage: check_published_unchanged.py BASE_SHA [HEAD_DIR]
"""

from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from learning_api.content_review import catalogue_review_items
from learning_api.course_catalogue import CourseCatalogue

_spec = importlib.util.spec_from_file_location(
    "check_publication_only", Path(__file__).with_name("check_publication_only.py")
)
_publication = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_publication)


def _content(document: dict) -> dict:
    """The file without its revision and without release status and review details,
    which publishing changes (the same fields check_publication_only.py allows)."""
    return _publication.strip({k: v for k, v in document.items() if k != "revision"})


def fingerprints(root: Path) -> dict[str, tuple[str, str]]:
    catalogue = CourseCatalogue(root, allow_drafts=True)
    return {
        f"{item.kind}:{item.stable_key}": (item.fingerprint, item.source_status)
        for item in catalogue_review_items(catalogue)
    }


_BASE_SNIPPET = """
import json, sys
from pathlib import Path
from learning_api.content_review import catalogue_review_items
from learning_api.course_catalogue import CourseCatalogue
catalogue = CourseCatalogue(Path(sys.argv[1]), allow_drafts=True)
print(json.dumps({
    f"{item.kind}:{item.stable_key}": [item.fingerprint, item.source_status]
    for item in catalogue_review_items(catalogue)
}))
"""


def base_fingerprints(base_root: Path) -> dict[str, tuple[str, str]]:
    """Load the base with the base's own code, so a content-model change on the
    head branch cannot make the old content unreadable."""
    env = dict(os.environ)
    env["PYTHONPATH"] = os.pathsep.join(
        [str(base_root / "services/learning_api/src"), str(base_root / "question_bank/src")]
    )
    out = subprocess.run(
        [sys.executable, "-c", _BASE_SNIPPET, str(base_root)],
        check=True,
        capture_output=True,
        text=True,
        env=env,
        cwd=base_root,
    ).stdout
    return {key: tuple(value) for key, value in json.loads(out).items()}


def changed_published(base: dict, head: dict) -> list[str]:
    """Items published before and after whose content changed."""
    return sorted(
        key
        for key, (fingerprint, status) in head.items()
        if status == "published"
        and key in base
        and base[key][1] == "published"
        and base[key][0] != fingerprint
    )


def changed_without_revision(head_root: Path, base_sha: str) -> list[str]:
    """Question and lesson files whose content changed but whose revision did not go up.

    Publishing (status, reviewed_at, reviewed_by, review_notes) is not a content change.
    """
    names = subprocess.run(
        [
            "git",
            "-C",
            str(head_root),
            "diff",
            "--name-only",
            "--diff-filter=M",
            base_sha,
            "--",
            "backend_resources/question_bank",
            "backend_resources/courses",
        ],
        check=True,
        capture_output=True,
        text=True,
    ).stdout.split()
    stale = []
    for name in names:
        if not name.endswith(".json") or (
            "/questions/" not in name and "/lessons/" not in name
        ):
            continue
        old = json.loads(
            subprocess.run(
                ["git", "-C", str(head_root), "show", f"{base_sha}:{name}"],
                check=True,
                capture_output=True,
                text=True,
            ).stdout
        )
        new = json.loads((head_root / name).read_text())
        if not isinstance(old, dict) or "revision" not in old:
            continue
        if _content(old) != _content(new) and new.get("revision", 0) <= old["revision"]:
            stale.append(name)
    return sorted(stale)


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print(__doc__)
        return 2
    base_sha = argv[1]
    head_root = Path(argv[2] if len(argv) > 2 else ".").resolve()
    with tempfile.TemporaryDirectory() as tmp:
        base_root = Path(tmp) / "base"
        subprocess.run(
            [
                "git",
                "-C",
                str(head_root),
                "worktree",
                "add",
                "--detach",
                "-q",
                str(base_root),
                base_sha,
            ],
            check=True,
        )
        try:
            base = base_fingerprints(base_root)
        finally:
            subprocess.run(
                [
                    "git",
                    "-C",
                    str(head_root),
                    "worktree",
                    "remove",
                    "--force",
                    str(base_root),
                ],
                check=False,
            )
    head = fingerprints(head_root)
    changed = changed_published(base, head)
    stale = changed_without_revision(head_root, base_sha)
    if changed:
        print(
            f"{len(changed)} published item(s) changed but are still marked published:"
        )
        for key in changed[:50]:
            print(f"  {key}")
        if len(changed) > 50:
            print(f"  ... and {len(changed) - 50} more")
        print(
            "Set each changed item back to draft (status 'draft', clear reviewed_at and reviewed_by, "
            "and say why in review_notes) so it is re-approved before publishing again."
        )
    if stale:
        print(
            f"{len(stale)} question or lesson file(s) changed without a higher revision:"
        )
        for name in stale[:50]:
            print(f"  {name}")
        if len(stale) > 50:
            print(f"  ... and {len(stale) - 50} more")
        print("Raise each file's revision by one (diagrams then need an -rN filename).")
    if changed or stale:
        return 1
    print(
        f"Published content unchanged ({sum(s == 'published' for _, s in head.values())} items checked); "
        "every changed question and lesson has a new revision."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
