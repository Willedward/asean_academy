import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "check_published_unchanged",
    Path(__file__).with_name("check_published_unchanged.py"),
)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def test_a_changed_published_item_is_reported():
    base = {"question:a": ("f1", "published"), "question:b": ("f2", "published")}
    head = {"question:a": ("f9", "published"), "question:b": ("f2", "published")}
    assert module.changed_published(base, head) == ["question:a"]


def test_sending_a_changed_item_back_to_draft_passes():
    base = {"question:a": ("f1", "published")}
    head = {"question:a": ("f9", "draft")}
    assert module.changed_published(base, head) == []


def test_new_and_newly_published_items_are_not_this_checks_concern():
    base = {"question:a": ("f1", "draft")}
    head = {"question:a": ("f9", "published"), "question:new": ("f3", "published")}
    assert module.changed_published(base, head) == []


def _repo(tmp_path, question):
    import json
    import subprocess

    path = tmp_path / "backend_resources/question_bank/x/v1/questions/q.json"
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps(question))
    run = lambda *a: subprocess.run(
        ["git", "-C", str(tmp_path), *a], check=True, capture_output=True
    )
    run("init", "-q")
    run("-c", "user.email=t@t", "-c", "user.name=t", "add", "-A")
    run("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "base")
    return path


def test_a_changed_question_needs_a_higher_revision(tmp_path):
    import json

    path = _repo(tmp_path, {"revision": 1, "prompt": "old"})
    path.write_text(json.dumps({"revision": 1, "prompt": "new"}))
    assert module.changed_without_revision(tmp_path, "HEAD") == [
        "backend_resources/question_bank/x/v1/questions/q.json"
    ]
    path.write_text(json.dumps({"revision": 2, "prompt": "new"}))
    assert module.changed_without_revision(tmp_path, "HEAD") == []
