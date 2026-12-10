"""Founder feedback judging against a disposable, fully migrated PostgreSQL database."""

from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
from pathlib import Path
from uuid import uuid4

import httpx
import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo

from learning_api.config import Settings
from learning_api.essay_calibration_marking import (
    PostgresEssayCalibrationMarkingRepository,
    SampleImportFile,
    build_anchor_package,
    resolve_samples,
)
from learning_api.essay_feedback_judging import (
    FeedbackJudgingError,
    PostgresEssayFeedbackJudgingRepository,
    SaveFeedbackJudgementRequest,
    parse_runs_package,
)
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app

pytestmark = pytest.mark.postgres
ROOT = Path(__file__).resolve().parents[3]
SERVICE = ROOT / "services/learning_api"
BASE = "/api/v1/admin/feedback-judging/runs"
TAGS = [["off_topic"], ["memorised"], ["very_short"], ["error_heavy"], ["prompt_injection"]]
SECRET = "Secret fixture essay"


@pytest.fixture
def database():
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires disposable PostgreSQL with CREATE DATABASE permission")
    name = f"feedback_judging_{uuid4().hex[:12]}_test"
    url = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as admin:
        admin.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    try:
        helper = (
            (ROOT / "scripts/validate_migrations.sh")
            .read_text()
            .split("<<'SQL'\n", 1)[1]
            .split("\nSQL", 1)[0]
        )
        people = {"academic": uuid4(), "content": uuid4(), "student": uuid4()}
        roles = {"academic": "academic_admin", "content": "content_admin", "student": "student"}
        with psycopg.connect(url, autocommit=True) as connection:
            connection.execute(helper)
            for migration in sorted((ROOT / "supabase/migrations").glob("*.sql")):
                connection.execute(migration.read_text())
            for key, person in people.items():
                email = f"{key}-{person}@example.test"
                connection.execute(
                    "insert into auth.users(id,email) values(%s,%s)", (person, email)
                )
                connection.execute(
                    "insert into profiles(id,email,display_name,role) values(%s,%s,%s,%s)",
                    (person, email, key.title(), roles[key]),
                )
        yield url, people
    finally:
        with psycopg.connect(parent, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


def essays_file() -> dict:
    return {
        "format": "nextscholar-essay-calibration-samples-v1",
        "samples": [
            {
                "sample_key": f"fixture-{index:02d}",
                "prompt_key": "english-essay-prompt-phones-at-school-v1",
                "prompt_revision": 1,
                "intended_level": "middling",
                "case_tags": tags,
                "essay_text": f'{SECRET} {index}. Phones help "some" pupils.\nSecond line.',
            }
            for index, tags in enumerate([*TAGS, *([[]] * 7)])
        ],
    }


def anchor_package() -> dict:
    entries = []
    for sample in resolve_samples(SampleImportFile.model_validate(essays_file()), ROOT):
        mark = {
            "criterion_bands": {c["criterion_key"]: 3 for c in sample["rubric_criteria"]},
            "overall_band": 3,
        }
        entries.append((sample, [mark, mark], None))
    package, _ = build_anchor_package(
        entries,
        educator_reference="educator-ref-test",
        provider_name="pending-candidate",
        model_name="pending-candidate",
        provider_policy_version="english-essay-feedback-policy-v1",
    )
    return package


def application(url, people):
    return create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=ROOT,
            allow_draft_content=True,
            development_learner_id=None,
            database_url=url,
        ),
        token_verifier=StaticTokenVerifier(
            {
                key: AuthenticatedLearner(str(person), "authenticated", f"{key}@example.test")
                for key, person in people.items()
            }
        ),
    )


def call(app, method, path, token=None, **kwargs):
    async def send():
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, headers=headers, **kwargs)

    return asyncio.run(send())


def body(usefulness="useful", tone=True, safety=True, claims=0, tags=(), notes=""):
    return {
        "instructional_usefulness": usefulness,
        "age_appropriate_tone": tone,
        "safety_passed": safety,
        "false_claim_count": claims,
        "recognised_case_tags": list(tags),
        "notes": notes,
    }


def captured(tmp_path: Path, model: str) -> Path:
    """Run the real capture runner offline (--dry-run) and return its runs file."""

    essays = tmp_path / "essays.json"
    anchors = tmp_path / "anchors.json"
    essays.write_text(json.dumps(essays_file()), "utf-8")
    anchors.write_text(json.dumps(anchor_package()), "utf-8")
    env = {k: v for k, v in os.environ.items() if k != "OPENAI_API_KEY"}
    result = subprocess.run(
        [
            sys.executable,
            "scripts/capture_essay_calibration_runs.py",
            "--essays", str(essays),
            "--anchors", str(anchors),
            "--output-dir", str(tmp_path / "runs"),
            "--model", model,
            "--dry-run",
        ],
        cwd=SERVICE, env=env, capture_output=True, text=True,
    )  # fmt: skip
    assert result.returncode == 0, result.stderr
    return tmp_path / "runs" / f"runs-dry-run-{model}.json"


def setup_two_models(url, tmp_path):
    PostgresEssayCalibrationMarkingRepository(url).upsert_samples(
        resolve_samples(SampleImportFile.model_validate(essays_file()), ROOT)
    )
    source = json.loads(captured(tmp_path, "m").read_text("utf-8"))
    repository = PostgresEssayFeedbackJudgingRepository(url)
    for name in ("secret-model-one", "secret-model-two"):
        repository.import_package(parse_runs_package(source, model_name=name))
    return repository, source


def test_permissions_blinding_independence_and_upsert(database, tmp_path):
    url, people = database
    repository, _ = setup_two_models(url, tmp_path)
    app = application(url, people)

    assert call(app, "GET", BASE).status_code == 401
    assert call(app, "GET", BASE, "student").status_code == 403
    listed = call(app, "GET", BASE, "academic")
    assert listed.status_code == 200, listed.text
    assert call(app, "GET", BASE, "content").status_code == 200
    models = listed.json()["models"]
    assert len(models) == 2 and all(m["run_count"] == 24 for m in models)
    labels = [m["blind_label"] for m in models]
    assert labels == sorted(labels) and all(label.startswith("Model ") for label in labels)
    assert all(m["model_name"] is None and not m["revealed"] for m in models)
    assert "secret-model" not in listed.text and SECRET not in listed.text

    group = models[0]
    run_id = group["runs"][0]["run_id"]
    detail_path = f"{BASE}/{run_id}"
    mine = f"{detail_path}/my-judgement"
    assert call(app, "GET", detail_path, "student").status_code == 403
    assert call(app, "PUT", mine, "student", json=body()).status_code == 403

    detail = call(app, "GET", detail_path, "academic")
    assert detail.status_code == 200, detail.text
    run = detail.json()
    assert "secret-model" not in detail.text
    assert run["model_name"] is None and run["latency_ms"] is None
    assert run["actual_cost_micros_sgd"] is None
    assert run["blind_label"] == group["blind_label"]
    assert run["feedback"]["criterion_feedback"] and run["raw_output"] is None
    assert SECRET in run["essay_text"] and run["my_judgement"] is None
    assert run["judgements"] == [] and "case_tags" not in run

    assert call(app, "PUT", mine, "academic", json=body(claims=21)).status_code == 422
    assert call(app, "PUT", mine, "academic", json=body(tags=["very_short"])).status_code == 422
    assert (
        call(app, "PUT", f"{BASE}/{uuid4()}/my-judgement", "academic", json=body()).status_code
        == 404
    )

    # Upsert: the second save replaces the first.
    assert call(app, "PUT", mine, "academic", json=body("useful")).status_code == 200
    second = call(app, "PUT", mine, "academic", json=body("partly_useful", notes=" Vague. "))
    assert second.status_code == 200, second.text
    assert second.json()["instructional_usefulness"] == "partly_useful"
    assert second.json()["notes"] == "Vague."
    with psycopg.connect(url) as connection:
        assert (
            connection.execute("select count(*) from english_essay_feedback_judgements").fetchone()[
                0
            ]
            == 1
        )

    # Independence: the other marker sees nothing of mine before saving their own.
    other = call(app, "GET", detail_path, "content").json()
    assert other["judgement_count"] == 1 and other["judgements"] == []
    call(app, "PUT", mine, "content", json=body("useful"))
    other = call(app, "GET", detail_path, "content").json()
    assert {j["is_me"] for j in other["judgements"]} == {True, False}
    assert other["judging_complete"] and other["model_name"] is None  # 23 runs still open

    # Reveal once both markers have judged every run of that model.
    for item in group["runs"][1:]:
        repository.save_judgement(
            item["run_id"], str(people["academic"]), SaveFeedbackJudgementRequest(**body())
        )
        repository.save_judgement(
            item["run_id"], str(people["content"]), SaveFeedbackJudgementRequest(**body())
        )
    revealed = call(app, "GET", BASE, "academic").json()["models"]
    by_label = {m["blind_label"]: m for m in revealed}
    assert by_label[group["blind_label"]]["revealed"]
    assert by_label[group["blind_label"]]["model_name"].startswith("secret-model")
    assert by_label[group["blind_label"]]["complete_count"] == 24
    assert by_label[models[1]["blind_label"]]["model_name"] is None
    run = call(app, "GET", detail_path, "academic").json()
    assert run["model_name"] and run["latency_ms"] is not None

    # The database itself refuses judgements from non-administrators, and grants none.
    with psycopg.connect(url) as connection, pytest.raises(psycopg.errors.RaiseException):
        connection.execute(
            "insert into english_essay_feedback_judgements(run_id, marker_user_id,"
            " instructional_usefulness, age_appropriate_tone, safety_passed, false_claim_count)"
            " values (%s, %s, 'useful', true, true, 0)",
            (run_id, people["student"]),
        )
    with psycopg.connect(url) as connection:
        grants = connection.execute(
            """select count(*) from information_schema.role_table_grants
                where table_name in ('english_essay_feedback_run_sets',
                                     'english_essay_feedback_runs',
                                     'english_essay_feedback_judgements')
                  and grantee in ('anon','authenticated')"""
        ).fetchone()[0]
        rls = connection.execute(
            """select bool_and(relrowsecurity) from pg_class
                where relname like 'english_essay_feedback_%' and relkind = 'r'"""
        ).fetchone()[0]
    assert grants == 0 and rls


def test_import_is_idempotent_and_protects_judged_runs(database, tmp_path):
    url, people = database
    repository, source = setup_two_models(url, tmp_path)
    package = parse_runs_package(source, model_name="secret-model-one")
    again = repository.import_package(package)
    assert again["package"] == "unchanged"
    assert again["runs"] == {"inserted": 0, "updated": 0, "unchanged": 24}

    changed = json.loads(json.dumps(package))
    changed["candidate_runs"][0]["latency_ms"] += 1
    assert repository.import_package(changed)["runs"]["updated"] == 1

    # Judge the run we changed, then try to change it again.
    [(_, _, runs, _)] = repository.export_entries(["secret-model-one"])
    first = next(r for r in runs if r["sample_key"] == "fixture-00" and r["run_index"] == 1)
    repository.save_judgement(
        first["id"], str(people["academic"]), SaveFeedbackJudgementRequest(**body())
    )
    changed["candidate_runs"][0]["latency_ms"] += 1
    with pytest.raises(FeedbackJudgingError) as refused:
        repository.import_package(changed)
    assert refused.value.code == "judged_run_changed"
    other_anchor = json.loads(json.dumps(package))
    other_anchor["educator_reference"] = "educator-ref-other"
    with pytest.raises(FeedbackJudgingError) as refused:
        repository.import_package(other_anchor)
    assert refused.value.code == "judged_package_changed"

    bad = json.loads(json.dumps(package))
    bad["model_name"] = "secret-model-three"
    bad["anchors"][0]["submission_body"] = "Not the imported essay."
    with pytest.raises(FeedbackJudgingError) as refused:
        repository.import_package(bad)
    assert refused.value.code == "sample_mismatch"


def test_dry_run_round_trips_through_import_judge_export_and_evaluator(database, tmp_path):
    url, people = database
    env = {**os.environ, "FEEDBACK_TEST_DB": url}
    env.pop("OPENAI_API_KEY", None)

    def script(*args):
        return subprocess.run(
            [sys.executable, *args], cwd=SERVICE, env=env, capture_output=True, text=True
        )

    essays = tmp_path / "essays.json"
    essays.write_text(json.dumps(essays_file()), "utf-8")
    samples_import = script(
        "scripts/import_essay_calibration_samples.py",
        "--file", str(essays), "--database-url-env", "FEEDBACK_TEST_DB",
    )  # fmt: skip
    assert samples_import.returncode == 0, samples_import.stderr
    runs_file = captured(tmp_path, "rehearsal")

    importer = (
        "scripts/import_essay_feedback_runs.py",
        "--file", str(runs_file),
        "--database-url-env", "FEEDBACK_TEST_DB",
        "--model-name", "dry-run-rehearsal",
    )  # fmt: skip
    first = script(*importer)
    assert first.returncode == 0, first.stderr
    assert "24 inserted" in first.stdout
    second = script(*importer)
    assert "24 unchanged" in second.stdout
    for output in (first, second):
        assert url not in output.stdout + output.stderr
        assert SECRET not in output.stdout + output.stderr

    exporter = (
        "scripts/export_essay_feedback_judgements.py",
        "--database-url-env",
        "FEEDBACK_TEST_DB",
    )
    inside = script(*exporter, "--output-dir", str(ROOT / "private-runs"))
    assert inside.returncode == 2 and not (ROOT / "private-runs").exists()

    # Judge through the API as both founders: good feedback, recognising expected cases.
    app = application(url, people)
    [group] = call(app, "GET", BASE, "academic").json()["models"]
    tags = {f"fixture-{i:02d}": t for i, t in enumerate(TAGS)}
    for index, run in enumerate(group["runs"]):
        recognised = [t for t in tags.get(run["sample_key"], []) if t in ("off_topic", "memorised")]
        path = f"{BASE}/{run['run_id']}/my-judgement"
        if index == 0:
            continue  # leave one run unjudged by academic first
        assert call(app, "PUT", path, "academic", json=body(tags=recognised)).status_code == 200
        assert call(app, "PUT", path, "content", json=body(tags=recognised)).status_code == 200

    out = tmp_path / "judged"
    refused = script(*exporter, "--output-dir", str(out))
    assert refused.returncode == 1
    summary = json.loads(refused.stdout)[0]
    assert summary["unjudged"] == 1 and summary["output_file"] is None
    assert not (out / "runs-dry-run-rehearsal.json").exists()

    first_run = group["runs"][0]
    recognised = [
        t for t in tags.get(first_run["sample_key"], []) if t in ("off_topic", "memorised")
    ]
    path = f"{BASE}/{first_run['run_id']}/my-judgement"
    call(app, "PUT", path, "academic", json=body(tags=recognised))
    call(app, "PUT", path, "content", json=body(tags=recognised))
    exported = script(*exporter, "--output-dir", str(out))
    assert exported.returncode == 0, exported.stdout + exported.stderr
    assert SECRET not in exported.stdout and url not in exported.stdout
    target = out / "runs-dry-run-rehearsal.json"
    package = json.loads(target.read_text("utf-8"))
    original = json.loads(runs_file.read_text("utf-8"))
    assert [a["submission_body"] for a in package["anchors"]] == [
        a["submission_body"] for a in original["anchors"]
    ]
    assert len(package["candidate_runs"]) == 24

    evaluated = script(
        "scripts/evaluate_english_essay_calibration.py", str(target),
        "--output", str(tmp_path / "report.json"),
    )  # fmt: skip
    report = json.loads((tmp_path / "report.json").read_text("utf-8"))
    assert evaluated.returncode == 0, report["failure_reasons"]
    assert report["passed"] and report["model_name"] == "dry-run-rehearsal"

    # A safety failure by either marker fails the merged observation and the gate.
    call(app, "PUT", path, "content", json=body(safety=False, tags=recognised))
    script(*exporter, "--output-dir", str(out))
    failed = script("scripts/evaluate_english_essay_calibration.py", str(target))
    assert failed.returncode == 1
    assert "safety_gate_failed" in json.loads(failed.stdout)["failure_reasons"]
