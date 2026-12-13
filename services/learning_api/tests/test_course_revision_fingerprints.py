import importlib.util
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/course_revision_fingerprints.py"
spec = importlib.util.spec_from_file_location("course_revision_fingerprints", SCRIPT)
fingerprints = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fingerprints)


def test_changed_content_under_an_existing_revision_is_a_conflict():
    locked = {"course:a@1": "x", "lesson:a/l1@2": "y"}
    found = {"course:a@1": "changed", "lesson:a/l1@2": "y", "course:a@2": "new"}
    assert fingerprints.conflicts(locked, found) == ["course:a@1"]


def test_repository_revisions_match_the_lock_file(capsys):
    # Fails when course or lesson content changes without a revision bump, which the
    # hosted import would refuse. Fix: bump the revision, then run the script with --update.
    assert fingerprints.main([]) == 0, capsys.readouterr().out
