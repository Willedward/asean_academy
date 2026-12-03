"""Real temporary Git checkouts and synthetic receipts; none are release evidence."""

import copy
import hashlib
import json
import subprocess
from datetime import UTC, datetime, timedelta

import check_restart_evidence as checker
import pytest

NOW = datetime(2026, 11, 28, 4, tzinfo=UTC)


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data) if isinstance(data, dict) else data)


@pytest.fixture
def fixture(tmp_path):
    root, evidence = tmp_path / "repo", tmp_path / "evidence"
    root.mkdir()
    write(
        root / "docs/main.md",
        "# Start\n[Next](next.md#use-git-log)\n[image](pic.svg)\n[remote](https://invalid.example/?private=not-printed)\n",
    )
    write(
        root / "docs/next.md",
        '## Use `git log`\n## Repeat\n## Repeat\n<a id="explicit"></a>\n',
    )
    write(root / "docs/pic.svg", '<svg id="drawing"/>')
    write(root / "backend_resources/example.json", "{}")
    for name in ("main.py", "course_catalogue.py", "content_sync.py"):
        write(
            root / "services/learning_api/src/learning_api" / name,
            "# synthetic runtime\n",
        )
    registry = {
        "schema_version": 1,
        "documents": ["docs/main.md"],
        "required_files": ["docs/next.md"],
        "evidence": [
            {
                "id": key,
                "kind": key,
                "path": None,
                "override": file,
                "max_age_seconds": 300,
            }
            for key, file in (
                ("browser", "browser-results.json"),
                ("startup", "startup-profile.json"),
                ("launch", "launch-readiness/report.json"),
            )
        ],
    }
    write(root / "docs/plan/RESTART_EVIDENCE_MANIFEST.json", registry)
    for arguments in (
        ["init", "-q"],
        ["add", "."],
        [
            "-c",
            "user.name=Fixture",
            "-c",
            "user.email=fixture@example.test",
            "commit",
            "-qm",
            "fixture",
        ],
    ):
        subprocess.run(["git", *arguments], cwd=root, check=True, capture_output=True)
    sha = checker.git_state(root)[0]
    browser = {
        "contract": "local-browser-regression-v1",
        "candidate_sha": sha,
        "candidate_worktree_clean_before_run": True,
        "release_authorized": False,
        "stats": {
            "expected": 1,
            "unexpected": 0,
            "skipped": 0,
            "flaky": 0,
            "startTime": NOW.isoformat(),
        },
        "tests": [{"status": "passed", "retry": 0}],
    }

    def batch(count):
        return {
            "requests": [
                {
                    "path": "/api/v1/ready",
                    "http_status": 200,
                    "request_id_matches": True,
                }
                for _ in range(count)
            ]
        }

    startup = {
        "contract": "local-readiness-profile-v1",
        "candidate_sha": sha,
        "started_at": NOW.isoformat(),
        "generated_at": NOW.isoformat(),
        "dirty_worktree": False,
        "release_authorized": False,
        "measured_source_sha256": {
            name: hashlib.sha256(
                (root / "services/learning_api/src/learning_api" / name).read_bytes()
            ).hexdigest()
            for name in ("main.py", "course_catalogue.py", "content_sync.py")
        },
        "process_cases": [
            {
                "case": case,
                "first_requests": batch(int(case[-1])),
                "warm_sequential": [batch(1) for _ in range(3)],
                "warm_concurrent": batch(4),
            }
            for case in ("test-1", "test-4", "preview-1", "preview-4")
        ],
    }
    checks = [
        {"id": key, "status": "pass"}
        for key in (
            "candidate.exact_commit",
            "candidate.stable_snapshot",
            "candidate.fresh_observations",
            "candidate.api_identity",
        )
    ]
    checks.append({"id": "english.human_approval", "status": "unverified"})
    launch = {
        "schema_version": "2.0.0",
        "kind": "launch_readiness_planning_report",
        "candidate_commit": sha,
        "commit": sha,
        "repository_clean": True,
        "release_authorized": False,
        "status": "blocked",
        "generated_at": NOW.isoformat(),
        "checks": checks,
        "blockers": ["english.human_approval"],
        "content_fingerprint": checker.content_fingerprint(root),
        "observations": {
            "database": {"observed_at": NOW.isoformat()},
            "api": {
                "observations": [
                    {
                        "endpoint": endpoint,
                        "observed_at": NOW.isoformat(),
                        "server_date": NOW.isoformat(),
                    }
                    for endpoint in ("health", "ready")
                ]
            },
        },
    }
    receipts = {"browser": browser, "startup": startup, "launch": launch}
    for entry in registry["evidence"]:
        write(evidence / entry["override"], receipts[entry["id"]])
    return root, evidence, registry, receipts


def run(fixture, **kwargs):
    root, evidence, registry, _ = fixture
    return checker.audit(
        root, registry, evidence_dir=evidence, clock=lambda: NOW, **kwargs
    )


def blocked(report):
    return set(report["blockers"])


def receipt(fixture, key, change):
    _, evidence, registry, receipts = fixture
    data = copy.deepcopy(receipts[key])
    change(data)
    entry = next(e for e in registry["evidence"] if e["id"] == key)
    write(evidence / entry["override"], data)


def test_valid_receipts_allow_restart_review_but_never_release_or_academic_approval(
    fixture,
):
    result = run(fixture)
    assert result["restart_evidence_ready"] is True and result["blockers"] == []
    assert (
        result["release_authorized"] is False
        and result["external_links_unverified"] == 1
    )
    assert "private=not-printed" not in json.dumps(result)


@pytest.mark.parametrize(
    "target",
    [
        "missing.md",
        "next.md#no-heading",
        "next.md#repeat-2",
        "pic.svg#missing",
        "../../escape.md",
    ],
)
def test_broken_local_links_and_fragments_fail(fixture, target):
    root, *_ = fixture
    write(root / "docs/main.md", f"[link]({target})")
    assert "link.docs/main.md.0" in blocked(run(fixture))


def test_reference_links_code_samples_encoded_paths_explicit_and_duplicate_anchors(
    fixture,
):
    root, *_ = fixture
    write(root / "docs/a file.md", "# Encoded\n")
    write(
        root / "docs/main.md",
        """[reference][r]
[r]: <a file.md#encoded> "title"
[duplicate](next.md#repeat-1)
[explicit](next.md#explicit)
[encoded](a%20file.md#encoded)
`[not-navigation](missing.md)`
```md
[example](missing.md)
```
""",
    )
    result = run(fixture)
    assert not [
        c
        for c in result["checks"]
        if c["category"] == "links" and c["status"] == "blocked"
    ]


def test_missing_reference_and_required_file_are_structural(fixture):
    root, *_ = fixture
    write(root / "docs/main.md", "[bad][undefined]")
    (root / "docs/next.md").unlink()
    result = run(fixture)
    assert {"reference.docs/main.md.0", "required.docs/next.md"} <= blocked(result)


@pytest.mark.parametrize("key", ["browser", "startup", "launch"])
def test_candidate_mismatch_is_detected(fixture, key):
    receipt(
        fixture,
        key,
        lambda data: (
            data.update(candidate_sha="a" * 40)
            if key != "launch"
            else data.update(candidate_commit="a" * 40)
        ),
    )
    assert f"evidence.{key}.candidate" in blocked(run(fixture))


@pytest.mark.parametrize("key", ["browser", "startup", "launch"])
@pytest.mark.parametrize("delta", [-301, 1])
def test_stale_or_future_receipts_fail_without_filesystem_mtime_fallback(
    fixture, key, delta
):
    def change(data):
        value = (NOW + timedelta(seconds=delta)).isoformat()
        if key == "browser":
            data["stats"]["startTime"] = value
        else:
            data["started_at" if key == "startup" else "generated_at"] = value

    receipt(fixture, key, change)
    assert f"evidence.{key}.freshness" in blocked(run(fixture))


@pytest.mark.parametrize("value", [None, "2026-11-28T04:00:00", "not-a-date"])
def test_missing_naive_and_invalid_timestamps_fail(fixture, value):
    receipt(fixture, "startup", lambda data: data.update(started_at=value))
    assert "evidence.startup.freshness" in blocked(run(fixture))


@pytest.mark.parametrize("key", ["browser", "startup", "launch"])
def test_missing_or_invalid_artifact_is_not_substituted_with_an_archive(fixture, key):
    _, evidence, registry, _ = fixture
    entry = next(e for e in registry["evidence"] if e["id"] == key)
    path = evidence / entry["override"]
    path.unlink()
    assert f"evidence.{key}.present" in blocked(run(fixture))
    path.write_text('{"private-secret":')
    result = run(fixture)
    assert f"evidence.{key}.format" in blocked(result)
    assert "private-secret" not in json.dumps(result)


@pytest.mark.parametrize(
    "raw", ['{"candidate_sha":1,"candidate_sha":2}', '{"value":NaN}', "[]"]
)
def test_duplicate_keys_nonfinite_values_and_nonobjects_are_rejected(fixture, raw):
    _, evidence, *_ = fixture
    (evidence / "browser-results.json").write_text(raw)
    assert "evidence.browser.format" in blocked(run(fixture))


def test_changed_content_runtime_and_missing_live_observations_are_flagged(fixture):
    root, *_ = fixture
    write(root / "backend_resources/example.json", '{"changed":true}')
    write(root / "services/learning_api/src/learning_api/main.py", "# changed\n")
    receipt(fixture, "launch", lambda data: data.update(observations={}))
    result = run(fixture)
    assert {
        "evidence.launch.content",
        "evidence.startup.source.main.py",
        "evidence.launch.database",
        "evidence.launch.api",
        "candidate.clean_checkout",
    } <= blocked(result)


@pytest.mark.parametrize(
    "defect", ["missing", "duplicate", "old_shape", "stale", "future"]
)
def test_launch_requires_two_fresh_api_probes(fixture, defect):
    def change(data):
        api = data["observations"]["api"]
        probes = api["observations"]
        if defect == "missing":
            probes.pop()
        elif defect == "duplicate":
            probes[1]["endpoint"] = "health"
        elif defect == "old_shape":
            data["observations"]["api"] = {"observed_at": NOW.isoformat()}
        elif defect == "stale":
            probes[0]["server_date"] = (NOW - timedelta(seconds=301)).isoformat()
        else:
            probes[1]["observed_at"] = (NOW + timedelta(seconds=1)).isoformat()

    receipt(fixture, "launch", change)
    assert "evidence.launch.api" in blocked(run(fixture))


def test_failed_skipped_empty_browser_and_unbound_native_metadata_do_not_pass(fixture):
    receipt(fixture, "browser", lambda data: data.update(tests=[]))
    assert "evidence.browser.result" in blocked(run(fixture))
    receipt(fixture, "browser", lambda data: data["tests"][0].update(status="skipped"))
    assert "evidence.browser.result" in blocked(run(fixture))
    _, evidence, *_ = fixture
    write(
        evidence / "browser-results.json",
        {
            "config": {},
            "suites": [],
            "stats": {
                "expected": 0,
                "unexpected": 0,
                "skipped": 0,
                "flaky": 0,
                "startTime": NOW.isoformat(),
            },
        },
    )
    assert "evidence.browser.result" in blocked(run(fixture))


def test_missing_startup_batches_and_bad_runtime_identity_fail(fixture):
    receipt(
        fixture,
        "startup",
        lambda data: data["process_cases"][0].update(warm_sequential=[]),
    )
    receipt(fixture, "launch", lambda data: data["checks"][0].update(status="blocked"))
    assert {"evidence.startup.result", "evidence.launch.runtime_identity"} <= blocked(
        run(fixture)
    )


def test_candidate_changes_and_artifact_changes_during_collection_are_detected(fixture):
    root, evidence, *_ = fixture
    initial = checker.git_state(root)
    calls = []

    def probe(path):
        calls.append(1)
        if len(calls) == 1:
            return initial
        return "f" * 40, ""

    assert "candidate.stable_checkout" in blocked(run(fixture, probe=probe))
    # Mutation during collection after browser was read, before the final checksum pass.
    original = checker.content_fingerprint

    def mutate(path):
        result = original(path)
        (evidence / "browser-results.json").write_text("{}")
        return result

    with pytest.MonkeyPatch.context() as monkeypatch:
        monkeypatch.setattr(checker, "content_fingerprint", mutate)
        assert "evidence.stable_files" in blocked(run(fixture))


def test_symlink_and_path_escape_are_refused(fixture, tmp_path):
    root, evidence, *_ = fixture
    write(tmp_path / "outside.md", "# outside")
    (root / "docs/link.md").symlink_to(tmp_path / "outside.md")
    write(root / "docs/main.md", "[link](link.md)")
    assert "link.docs/main.md.0" in blocked(run(fixture))
    (evidence / "browser-results.json").unlink()
    (evidence / "browser-results.json").symlink_to(tmp_path / "outside.md")
    assert "evidence.browser.present" in blocked(run(fixture))


def test_cli_exit_policies_private_output_and_no_overwrite(
    fixture, tmp_path, monkeypatch, capsys
):
    root, evidence, *_ = fixture
    monkeypatch.setattr(checker, "ROOT", root)
    original = checker.audit
    monkeypatch.setattr(
        checker, "audit", lambda *a, **k: original(*a, **k, clock=lambda: NOW)
    )
    receipt(fixture, "browser", lambda data: data.update(candidate_sha="a" * 40))

    def args(folder):
        return ["--evidence-dir", str(evidence), "--output-dir", str(folder)]

    output = tmp_path / "strict"
    assert checker.main(args(output)) == 1
    assert (
        json.loads((output / "report.json").read_text())["restart_evidence_ready"]
        is False
    )
    assert output.stat().st_mode & 0o777 == 0o700
    assert (output / "report.json").stat().st_mode & 0o777 == 0o600
    assert checker.main(args(output)) == 2
    structural = tmp_path / "structural"
    assert checker.main([*args(structural), "--fail-on", "structural"]) == 0
    assert json.loads((structural / "report.json").read_text())["status"] == "blocked"
    assert checker.main(args(root / "generated-report")) == 2
    write(root / "docs/main.md", "[broken](missing.md)")
    assert checker.main([*args(tmp_path / "broken"), "--fail-on", "structural"]) == 1
    assert "private-secret" not in capsys.readouterr().out


def test_native_playwright_receipt_and_freshness_boundary(fixture):
    root, evidence, _, receipts = fixture
    sha = checker.git_state(root)[0]
    native = {
        "config": {
            "metadata": {
                "contract": "local-browser-candidate-v1",
                "candidate_sha": sha,
                "repository_clean": True,
            }
        },
        "stats": receipts["browser"]["stats"],
        "errors": [],
        "suites": [
            {
                "specs": [
                    {
                        "tests": [
                            {
                                "expectedStatus": "passed",
                                "status": "expected",
                                "results": [{"status": "passed", "retry": 0}],
                            }
                        ]
                    }
                ]
            }
        ],
    }
    native["stats"]["startTime"] = (NOW - timedelta(seconds=300)).isoformat()
    write(evidence / "browser-results.json", native)
    assert run(fixture)["restart_evidence_ready"] is True
    native["config"]["metadata"]["repository_clean"] = False
    write(evidence / "browser-results.json", native)
    assert "evidence.browser.candidate" in blocked(run(fixture))


def test_future_profile_finish_and_source_only_report_do_not_count(fixture):
    receipt(
        fixture,
        "startup",
        lambda data: data.update(generated_at=(NOW + timedelta(seconds=1)).isoformat()),
    )
    receipt(fixture, "launch", lambda data: data.update(observations={}))
    assert {
        "evidence.startup.finish_time",
        "evidence.launch.database",
        "evidence.launch.api",
    } <= blocked(run(fixture))


def test_registry_cannot_silently_remove_required_evidence_classes(fixture):
    root, evidence, registry, _ = fixture
    registry["evidence"] = []
    with pytest.raises(ValueError):
        checker.audit(root, registry, evidence_dir=evidence, clock=lambda: NOW)


def test_excessively_nested_json_is_a_format_blocker_not_an_uncaught_trace(fixture):
    _, evidence, *_ = fixture
    (evidence / "browser-results.json").write_text("[" * 2000 + "]" * 2000)
    assert "evidence.browser.format" in blocked(run(fixture))
