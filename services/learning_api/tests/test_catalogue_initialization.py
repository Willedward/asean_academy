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


@pytest.mark.parametrize("kind", ["math", "english", "math_review", "english_review", "english_batches"])
def test_failed_validation_is_not_cached_as_success(tmp_path, monkeypatch, kind):
    catalogue = source(tmp_path)
    calls = []

    def validate(*args):
        calls.append(1)
        if len(calls) == 1:
            return SimpleNamespace(valid=False)
        return valid_course() if kind == "math" else SimpleNamespace(valid=True, catalogue=object())

    validator, attribute = {
        "math": ("validate_course", "reports"),
        "english": ("validate_english_foundation", "english_learner_report"),
        "math_review": ("validate_catalogue", "review_catalogue_report"),
        "english_review": ("validate_english_foundation", "english_review_report"),
        "english_batches": ("validate_english_authoring", "english_review_question_batches"),
    }[kind]
    monkeypatch.setattr(course_catalogue, validator, lambda *a, **kw: validate(*a))
    monkeypatch.setattr(course_catalogue, "question_batch_map", lambda *a: {})

    def read():
        return getattr(catalogue, attribute)

    with pytest.raises(CatalogueError):
        read()
    assert read() is read()
    assert len(calls) == 2


def test_concurrent_review_and_diagram_reads_validate_each_source_once(tmp_path, monkeypatch):
    catalogue = source(tmp_path)
    bank = tmp_path / course_catalogue.BANK_ROOT / "secondary_1/g1/v1/batches/example.json"
    bank.parent.mkdir(parents=True)
    bank.write_text("{}")
    counts = {}
    lock = Lock()

    def count(name, result):
        with lock:
            counts[name] = counts.get(name, 0) + 1
        sleep(0.03)
        return result

    report = SimpleNamespace(valid=True, questions=[SimpleNamespace(stable_key="example")])
    monkeypatch.setattr(course_catalogue, "validate_catalogue", lambda *a: count("math", report))
    monkeypatch.setattr(course_catalogue, "load_manifest", lambda *a: count(
        "manifest", SimpleNamespace(question_keys=["example"], batch_id="example-b001")))
    monkeypatch.setattr(course_catalogue, "validate_english_foundation", lambda *a: count("english", report))
    monkeypatch.setattr(course_catalogue, "validate_english_authoring", lambda *a, **kw: count("english_authoring", report))
    monkeypatch.setattr(course_catalogue, "question_batch_map", lambda *a: count("english_batches", {}))
    barrier = Barrier(4)

    def read(index):
        barrier.wait(timeout=5)
        # Diagram lookup and reviewer inventory may reach the same cold bank concurrently.
        if index % 2:
            assert catalogue.review_questions is report.questions
        return (catalogue.review_question_batches, catalogue.english_review_report,
                catalogue.english_review_question_batches)

    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(read, index) for index in range(4)]
        results = [future.result(timeout=5) for future in futures]
    assert counts == {"math": 1, "manifest": 1, "english": 1, "english_authoring": 1, "english_batches": 1}
    assert all(all(a is b for a, b in zip(result, results[0], strict=True)) for result in results)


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
