"""After an ext3 topic: Sec 1 course revision 45 (mixed 46), pinned counts, fingerprint lock.

Every Sec 1 topic in this branch shares revision 45/46 (none is published yet), so the lock
entries for those two revisions are recomputed each time.

    python ext3_finish.py
"""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
COURSE = ROOT / "backend_resources/courses/g3_math/secondary_1/n1/v1"
LOCK = ROOT / "backend_resources/courses/revision-fingerprints.json"
REVISION, MIXED = 45, 46
API_PY = "/private/tmp/ns-pool/services/learning_api/.venv/bin/python"


def set_revisions():
    course = COURSE / "course.json"
    text = course.read_text()
    text = re.sub(r'^  "revision": \d+,', f'  "revision": {REVISION},', text, count=1, flags=re.M)
    course.write_text(text)
    edition = COURSE / "mixed/edition.json"
    text = re.sub(r'"course_revision": \d+,', f'"course_revision": {MIXED},', edition.read_text(), count=1)
    edition.write_text(text)
    fixture = ROOT / "apps/web/src/fixtures/course-map.json"
    text = re.sub(r'^  "revision": \d+,', f'  "revision": {REVISION},', fixture.read_text(), count=1, flags=re.M)
    fixture.write_text(text)


def allocated():
    course = json.loads((COURSE / "course.json").read_text())
    return sum(course["question_allocation_counts"].values())


def pin(sec1_total):
    """Sec 1 allocates sec1_total questions; the learner bank adds Sec 2's 978."""
    learner = sec1_total + 978
    edits = {
        "question_bank/tests/test_course_validation.py": [
            (r'(report\.as_dict\(\)\["allocated_question_count"\] == )1\d\d\d', rf"\g<1>{sec1_total}"),
            (r"(assert len\(allocated\) == )1\d\d\d", rf"\g<1>{sec1_total}"),
            (r"(assert len\(set\(allocated\)\) == )1\d\d\d", rf"\g<1>{sec1_total}")],
        "services/learning_api/tests/test_courses.py": [
            (r"(assert len\(catalogue\.questions\) == )1\d\d\d", rf"\g<1>{sec1_total}")],
        "services/learning_api/tests/test_two_course_learner.py": [
            (r"(len\(QUESTIONS\) == )2\d\d\d", rf"\g<1>{learner}"),
            (r"(assert len\(CATALOGUE\.questions\) == )1\d\d\d", rf"\g<1>{sec1_total}")],
        "services/learning_api/tests/test_launch_readiness.py": [
            (r'(\["questions"\] == )2\d\d\d', rf"\g<1>{learner}")],
        "services/learning_api/tests/test_content_sync.py": [
            (r'(result\["questions"\] == )2\d\d\d', rf"\g<1>{learner}")],
        "services/learning_api/tests/test_beta_release.py": [
            (r'(snapshot\["questions"\] == )2\d\d\d', rf"\g<1>{learner}")],
        "services/learning_api/tests/test_bootstrap.py": [
            (r'(result\["questions"\] == )2\d\d\d', rf"\g<1>{learner}")],
    }
    for name, subs in edits.items():
        path = ROOT / name
        text = path.read_text()
        for pattern, repl in subs:
            text, n = re.subn(pattern, repl, text)
            assert n >= 1, (name, pattern)
        path.write_text(text)


def lock():
    data = json.loads(LOCK.read_text())
    for key in [k for k in data if k in (f"course:g3-sec1-math@{REVISION}", f"course:g3-sec1-math@{MIXED}")]:
        del data[key]
    LOCK.write_text(json.dumps(data, indent=1, sort_keys=True) + "\n")
    subprocess.run([API_PY, "scripts/course_revision_fingerprints.py", "--update"], check=True,
                   cwd=ROOT / "services/learning_api",
                   env={"PYTHONPATH": "src:../../question_bank/src", "PATH": "/usr/bin:/bin"})


if __name__ == "__main__":
    set_revisions()
    total = allocated()
    pin(total)
    lock()
    print("Sec 1 allocates", total)
