"""The load-test script stays local unless a hosted run is spelled out."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/load_test.py"


@pytest.fixture(scope="module")
def load_test():
    spec = importlib.util.spec_from_file_location("load_test_script", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    # Dataclasses look the module up in sys.modules while the class is built.
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def test_hosted_targets_need_the_explicit_flag(load_test):
    with pytest.raises(SystemExit, match="not local"):
        load_test.main(["run", "--target", "https://api.example.test", "--duration", "1"])
    with pytest.raises(SystemExit, match="only writes to a local database"):
        load_test.main(["seed-local", "--database-url", "postgresql://db.example.test/x"])
    with pytest.raises(SystemExit, match="only touches a local database"):
        load_test.main(["cleanup-local", "--database-url", "postgresql://db.example.test/x"])


def test_load_test_accounts_are_clearly_marked(load_test):
    assert load_test.learner_email(7) == "load-0007@loadtest.invalid"
    assert load_test.learner_id(7) == load_test.learner_id(7) != load_test.learner_id(8)


def test_percentiles_and_lesson_discovery(load_test):
    assert load_test.percentile([5, 1, 3, 2, 4], 0.5) == 3
    assert load_test.percentile([], 0.95) == 0
    course = {"units": [{"lessons": [{"lesson_key": "n1-lesson-01"}, {"title": "x"}]},
                        {"lessons": [{"lesson_key": "g1-lesson-02"}]}]}
    assert load_test._lesson_keys(course) == ["n1-lesson-01", "g1-lesson-02"]
