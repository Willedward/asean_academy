"""Prove that a publication branch changes release status only, never teaching content."""

from __future__ import annotations

import json
import subprocess
import sys

GENERATED_FIXTURES = "apps/web/src/fixtures/"
ALLOWED = {"status", "reviewed_at", "reviewed_by", "review_notes"}


def strip(value):
    if isinstance(value, dict):
        return {
            key: _without_checksums(item) if key == "source_references" else strip(item)
            for key, item in value.items()
            if key not in ALLOWED
        }
    return [strip(item) for item in value] if isinstance(value, list) else value


def _without_checksums(references):
    # A published source file changes its checksum, so references to it are refreshed too.
    if not isinstance(references, list):
        return strip(references)
    return [
        {key: item for key, item in reference.items() if key != "sha256"}
        if isinstance(reference, dict) else reference
        for reference in references
    ]


def git(*arguments: str) -> str:
    return subprocess.run(["git", *arguments], check=True, capture_output=True, text=True).stdout


def problems(base: str, head: str) -> list[str]:
    found = []
    changes = git("diff", "--name-status", "--no-renames", "-z", f"{base}...{head}").split("\0")[:-1]
    start = git("merge-base", base, head).strip()
    for kind, path in zip(changes[::2], changes[1::2], strict=True):
        if kind == "M" and path.startswith(GENERATED_FIXTURES) and path.endswith(".json"):
            continue  # regenerated from the content; the web job proves they match it
        if kind != "M" or not path.startswith("backend_resources/") or not path.endswith(".json"):
            found.append(f"{path}: only existing content files may change")
            continue
        before, after = (json.loads(git("show", f"{commit}:{path}")) for commit in (start, head))
        if strip(before) != strip(after):
            found.append(f"{path}: teaching content changed")
    return found


if __name__ == "__main__":
    errors = problems(sys.argv[1], sys.argv[2])
    print("\n".join(errors[:20]) or "Only release status and review details changed.")
    raise SystemExit(bool(errors))
