import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "check_published_unchanged", Path(__file__).with_name("check_published_unchanged.py")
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
