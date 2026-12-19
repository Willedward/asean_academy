"""Fail when a pull request changes content that is already published.

A deploy only accepts published items whose exact fingerprint was approved in the
hosted database. Changing a published item without setting it back to draft makes
the deploy fail and takes the API down, so this catches it before merging.

Usage: check_published_unchanged.py BASE_SHA [HEAD_DIR]
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
from pathlib import Path

from learning_api.content_review import catalogue_review_items
from learning_api.course_catalogue import CourseCatalogue


def fingerprints(root: Path) -> dict[str, tuple[str, str]]:
    catalogue = CourseCatalogue(root, allow_drafts=True)
    return {
        f"{item.kind}:{item.stable_key}": (item.fingerprint, item.source_status)
        for item in catalogue_review_items(catalogue)
    }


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


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print(__doc__)
        return 2
    base_sha = argv[1]
    head_root = Path(argv[2] if len(argv) > 2 else ".").resolve()
    with tempfile.TemporaryDirectory() as tmp:
        base_root = Path(tmp) / "base"
        subprocess.run(
            ["git", "-C", str(head_root), "worktree", "add", "--detach", "-q", str(base_root), base_sha],
            check=True,
        )
        try:
            base = fingerprints(base_root)
        finally:
            subprocess.run(
                ["git", "-C", str(head_root), "worktree", "remove", "--force", str(base_root)],
                check=False,
            )
    head = fingerprints(head_root)
    changed = changed_published(base, head)
    if not changed:
        print(f"Published content unchanged ({sum(s == 'published' for _, s in head.values())} items checked).")
        return 0
    print(f"{len(changed)} published item(s) changed but are still marked published:")
    for key in changed[:50]:
        print(f"  {key}")
    if len(changed) > 50:
        print(f"  ... and {len(changed) - 50} more")
    print(
        "Set each changed item back to draft (status 'draft', clear reviewed_at and reviewed_by, "
        "and say why in review_notes) so it is re-approved before publishing again."
    )
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
