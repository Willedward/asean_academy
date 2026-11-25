"""Concurrent cold source validation must run once per serving snapshot, without hiding failures."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Event, Lock
from time import sleep
from types import SimpleNamespace

import pytest

from learning_api import course_catalogue
from learning_api.course_catalogue import CatalogueError, CourseCatalogue


def source(root):
    path = root / course_catalogue.COURSE_CATALOGUE_ROOT / "secondary_1/n1/v1/course.json"
    path.parent.mkdir(parents=True)
    path.write_text("{}")
    return CourseCatalogue(root, allow_drafts=True)


def valid_course():
    return SimpleNamespace(
        valid=True, course=SimpleNamespace(stable_key="g3-sec1-math"), pools=object()
    )


def test_concurrent_cold_requests_share_validated_math_and_english_snapshots(tmp_path, monkeypatch):
    catalogue = source(tmp_path)
    counts = {"math": 0, "english": 0}
    lock = Lock()

    def validate(kind, result):
        with lock:
            counts[kind] += 1
        sleep(0.03)  # Widen the first-access race; never wait on a second initializer.
        return result

    monkeypatch.setattr(
        course_catalogue, "validate_course", lambda *a: validate("math", valid_course())
    )
    monkeypatch.setattr(
        course_catalogue,
        "validate_english_foundation",
        lambda *a: validate("english", SimpleNamespace(valid=True, catalogue=object())),
    )
    barrier = Barrier(4)

    def read():
        barrier.wait(timeout=5)
        # The legacy alias must resolve to the same underlying course during the race.
        return catalogue.report, catalogue.english_learner_report

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = [future.result(timeout=5) for future in [pool.submit(read) for _ in range(4)]]
    assert counts == {"math": 1, "english": 1}
    assert all(math is results[0][0] and english is results[0][1] for math, english in results)
    assert catalogue.report is results[0][0]
    assert counts == {"math": 1, "english": 1}


@pytest.mark.parametrize("kind", ["math", "english"])
def test_failed_validation_is_not_cached_as_success(tmp_path, monkeypatch, kind):
    catalogue = source(tmp_path)
    calls = []

    def validate(*args):
        calls.append(1)
        if len(calls) == 1:
            return SimpleNamespace(valid=False)
        return valid_course() if kind == "math" else SimpleNamespace(valid=True, catalogue=object())

    monkeypatch.setattr(
        course_catalogue,
        "validate_course" if kind == "math" else "validate_english_foundation",
        validate,
    )

    def read():
        return catalogue.reports if kind == "math" else catalogue.english_learner_report

    with pytest.raises(CatalogueError):
        read()
    assert read() is read()
    assert len(calls) == 2


def test_independent_app_catalogues_do_not_share_a_global_initialization_lock(
    tmp_path, monkeypatch
):
    slow, fast = source(tmp_path / "slow"), source(tmp_path / "fast")
    entered, release = Event(), Event()

    def validate(path, *args):
        if "slow" in path.parts:
            entered.set()
            assert release.wait(timeout=5)
        return valid_course()

    monkeypatch.setattr(course_catalogue, "validate_course", validate)
    with ThreadPoolExecutor(max_workers=2) as pool:
        waiting = pool.submit(lambda: slow.reports)
        assert entered.wait(timeout=5)
        try:
            assert pool.submit(lambda: fast.reports).result(timeout=2)
        finally:
            release.set()
        assert waiting.result(timeout=5)
