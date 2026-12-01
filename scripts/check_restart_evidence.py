"""Offline restart inventory/evidence audit. Never approves content or authorises release."""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import re
import subprocess
import unicodedata
from datetime import UTC, datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
SHA = re.compile(r"[0-9a-f]{40}\Z")
DIGEST = re.compile(r"[0-9a-f]{64}\Z")
STRUCTURAL = {"inventory", "links", "format"}
MAX_BYTES = 20 * 1024 * 1024


def git_state(root):
    def git(*args):
        return subprocess.run(
            ["git", *args], cwd=root, check=True, capture_output=True, text=True
        ).stdout.strip()

    return git("rev-parse", "HEAD"), git(
        "status", "--porcelain", "--untracked-files=all"
    )


def safe_path(base, name):
    if not isinstance(name, str) or not name or Path(name).is_absolute():
        raise ValueError("Expected a relative path")
    if base.is_symlink():
        raise ValueError("Symlink evidence roots are not accepted")
    base = base.resolve(strict=True)
    path = base / name
    if not path.resolve().is_relative_to(base):
        raise ValueError("Path escapes scope")
    for component in (path, *path.parents):
        if component == base:
            break
        if component.is_symlink():
            raise ValueError("Symlink evidence is not accepted")
    return path


def read_text(path):
    if not path.is_file() or path.stat().st_size > MAX_BYTES:
        raise ValueError("Missing or oversized file")
    return path.read_text(encoding="utf-8")


def prose(text):
    """Ignore fenced/inline code, where sample links are not document navigation."""
    result, fence = [], None
    for line in text.splitlines():
        marker = re.match(r"^ {0,3}(`{3,}|~{3,})", line)
        if marker:
            token = marker[1]
            if fence is None:
                fence = token
            elif token[0] == fence[0] and len(token) >= len(fence):
                fence = None
            result.append("")
        else:
            result.append("" if fence else line)
    return "\n".join(result)


class HtmlLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links, self.anchors = [], set()

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        for key in ("id", "name" if tag == "a" else "id"):
            if values.get(key):
                self.anchors.add(values[key])
        key = "href" if tag == "a" else "src" if tag == "img" else None
        if key and values.get(key):
            self.links.append(values[key])


def destination(value):
    value = value.lstrip()
    if value.startswith("<"):
        return value[1 : value.index(">")]
    result, depth, escaped = [], 0, False
    for character in value:
        if escaped:
            result.append(character)
            escaped = False
        elif character == "\\":
            escaped = True
        elif character == "(":
            depth += 1
            result.append(character)
        elif character == ")":
            if depth == 0:
                break
            depth -= 1
            result.append(character)
        elif character.isspace() and depth == 0:
            break
        else:
            result.append(character)
    return "".join(result)


def markdown_links(text):
    text = re.sub(r"(`+).*?\1", "", prose(text))
    definitions = {
        match[1].strip().casefold(): destination(match[2])
        for match in re.finditer(r"(?m)^ {0,3}\[([^]\n]+)\]:\s*(.+)$", text)
    }
    found = [
        destination(text[match.end() :])
        for match in re.finditer(r"!?\[[^]\n]*\]\(", text)
    ]
    unresolved = []
    for match in re.finditer(r"!?\[([^]\n]+)\]\[([^]\n]*)\]", text):
        name = (match[2] or match[1]).strip().casefold()
        if name in definitions:
            found.append(definitions[name])
        else:
            unresolved.append(name)
    for match in re.finditer(r"(?<!!)\[([^]\n]+)\](?![(:\[])", text):
        if match[1].strip().casefold() in definitions:
            found.append(definitions[match[1].strip().casefold()])
    parser = HtmlLinks()
    parser.feed(text)
    return found + parser.links, unresolved


def anchors(text):
    text = prose(text)
    parser = HtmlLinks()
    parser.feed(text)
    result = set(parser.anchors)
    lines = text.splitlines()
    for position, line in enumerate(lines):
        heading = re.match(r"^ {0,3}#{1,6}\s+(.+?)(?:\s+#+\s*)?$", line)
        label = (
            heading[1]
            if heading
            else (
                lines[position - 1]
                if position and re.fullmatch(r" {0,3}(?:=+|-+)\s*", line)
                else None
            )
        )
        if not label:
            continue
        label = re.sub(r"!?\[([^]]+)\]\([^)]*\)", r"\1", label)
        label = html.unescape(re.sub(r"<[^>]+>", "", label)).lower()
        slug = "".join(
            c for c in label if c in " _-" or unicodedata.category(c)[0] in "LMN"
        ).replace(" ", "-")
        candidate, number = slug, 0
        while candidate in result:
            number += 1
            candidate = f"{slug}-{number}"
        result.add(candidate)
    return result


def content_fingerprint(root):
    """Same source identity as launch_readiness.content_fingerprint, without API imports."""
    digest, count = hashlib.sha256(), 0
    for path in sorted((root / "backend_resources").rglob("*")):
        if (
            not path.is_file()
            or path.suffix.lower() not in {".json", ".svg", ".png", ".webp"}
            or "review_packets" in path.parts
        ):
            continue
        path = safe_path(root, path.relative_to(root).as_posix())
        digest.update(path.relative_to(root).as_posix().encode() + b"\0")
        digest.update(hashlib.sha256(path.read_bytes()).digest())
        count += 1
    return {"sha256": digest.hexdigest(), "file_count": count}


def instant(value):
    if not isinstance(value, str):
        raise TypeError("Missing timestamp")
    result = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if result.tzinfo is None:
        raise ValueError("Timestamp must have a timezone")
    return result.astimezone(UTC)


def fresh_observation(value, now, max_age):
    try:
        return 0 <= (now - instant(value)).total_seconds() <= max_age
    except (ValueError, TypeError):
        return False


def browser_metadata(data):
    if data.get("contract") == "local-browser-regression-v1":
        tests = data["tests"]
        passed = bool(tests) and all(
            t["status"] == "passed" and t["retry"] == 0 for t in tests
        )
        metadata = {
            "candidate_sha": data.get("candidate_sha"),
            "repository_clean": data.get("candidate_worktree_clean_before_run"),
        }
    else:
        metadata, tests = data["config"].get("metadata", {}), []

        def visit(suite):
            for spec in suite.get("specs", []):
                tests.extend(spec["tests"])
            for child in suite.get("suites", []):
                visit(child)

        for suite in data["suites"]:
            visit(suite)
        passed = (
            metadata.get("contract") == "local-browser-candidate-v1"
            and bool(tests)
            and all(
                t["expectedStatus"] == "passed"
                and t["status"] == "expected"
                and len(t["results"]) == 1
                and t["results"][0]["status"] == "passed"
                and t["results"][0]["retry"] == 0
                for t in tests
            )
        )
    stats = data["stats"]
    passed = (
        passed and type(stats["expected"]) is int and stats["expected"] == len(tests)
    )
    passed = (
        passed
        and all(
            type(stats[key]) is int and stats[key] == 0
            for key in ("unexpected", "skipped", "flaky")
        )
        and not data.get("errors")
    )
    return metadata, stats["startTime"], bool(passed)


def strict_json(raw):
    def object_pairs(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError("Duplicate JSON key")
            result[key] = value
        return result

    def invalid_constant(value):
        raise ValueError("Nonfinite JSON number")

    return json.loads(
        raw, object_pairs_hook=object_pairs, parse_constant=invalid_constant
    )


def audit(
    root,
    manifest,
    *,
    candidate=None,
    evidence_dir=None,
    clock=lambda: datetime.now(UTC),
    probe=git_state,
):
    root = root.resolve()
    started, checks = clock(), []
    initial = probe(root)
    candidate = initial[0] if candidate is None else candidate

    def check(code, category, passed, action, **details):
        checks.append(
            dict(
                id=code,
                category=category,
                status="pass" if passed else "blocked",
                next_action=action,
                **details,
            )
        )

    if not isinstance(manifest, dict):
        raise TypeError("Unsupported registry")
    if (
        type(manifest.get("schema_version")) is not int
        or manifest.get("schema_version") != 1
        or not all(
            isinstance(manifest.get(key), list) and manifest[key]
            for key in ("documents", "required_files", "evidence")
        )
        or {(e["id"], e["kind"]) for e in manifest["evidence"]}
        != {("browser", "browser"), ("startup", "startup"), ("launch", "launch")}
        or len(manifest["evidence"]) != 3
    ):
        raise ValueError("Unsupported registry")
    check(
        "candidate.exact_checkout",
        "candidate",
        bool(SHA.fullmatch(candidate)) and candidate == initial[0],
        "Use the exact checked-out 40-character candidate SHA.",
    )
    check(
        "candidate.clean_checkout",
        "candidate",
        not initial[1],
        "Commit/reconcile changes before collecting current-candidate evidence.",
    )
    cache, external = {}, 0
    for name in manifest["documents"]:
        try:
            text = read_text(safe_path(root, name))
            cache[name] = text
            links, missing = markdown_links(text)
            check(
                f"document.{name}",
                "inventory",
                True,
                "Keep the active restart document available.",
            )
            for number, _ in enumerate(missing):
                check(
                    f"reference.{name}.{number}",
                    "links",
                    False,
                    "Define the missing Markdown reference target.",
                )
            for number, link in enumerate(links):
                parsed = urlsplit(html.unescape(link))
                if parsed.scheme or parsed.netloc:
                    external += 1
                    continue
                relative = unquote(parsed.path)
                path = (
                    (Path(name).parent / relative).as_posix()
                    if relative and not relative.startswith("/")
                    else relative.lstrip("/")
                    if relative
                    else name
                )
                try:
                    target = safe_path(root, path)
                    exists = target.exists()
                    if exists and parsed.fragment:
                        fragment = unquote(parsed.fragment)
                        if target.suffix.lower() == ".md":
                            cache.setdefault(path, read_text(target))
                            exists = fragment in anchors(cache[path])
                        elif re.fullmatch(r"L\d+(?:-L\d+)?", fragment):
                            positions = [int(v) for v in re.findall(r"\d+", fragment)]
                            exists = (
                                min(positions) >= 1
                                and max(positions)
                                <= len(read_text(target).splitlines())
                                and positions == sorted(positions)
                            )
                        else:
                            parser = HtmlLinks()
                            parser.feed(read_text(target))
                            exists = fragment in parser.anchors
                    check(
                        f"link.{name}.{number}",
                        "links",
                        exists,
                        "Repair the local file/heading/image link; external links are not fetched.",
                        target=path,
                    )
                except (ValueError, OSError, UnicodeError):
                    check(
                        f"link.{name}.{number}",
                        "links",
                        False,
                        "Use an existing local target inside the checkout; symlink escapes are refused.",
                    )
        except (ValueError, OSError, UnicodeError):
            check(
                f"document.{name}",
                "inventory",
                False,
                "Restore the required active restart document.",
            )
    for name in manifest["required_files"]:
        try:
            read_text(safe_path(root, name))
            ok = True
        except (ValueError, OSError, UnicodeError):
            ok = False
        check(
            f"required.{name}",
            "inventory",
            ok,
            "Restore the required committed artifact; do not fabricate evidence.",
        )
    observed_files = []
    for entry in manifest["evidence"]:
        label = entry["id"]
        age_limit = entry["max_age_seconds"]
        if type(age_limit) is not int or not 1 <= age_limit <= 604800:
            raise ValueError("Invalid age policy")
        try:
            base, name = (
                (evidence_dir, entry["override"])
                if evidence_dir is not None
                else (root, entry["path"])
            )
            if name is None:
                raise FileNotFoundError()
            raw = read_text(safe_path(base, name))
        except (ValueError, OSError, UnicodeError):
            check(
                f"evidence.{label}.present",
                "current_evidence",
                False,
                "Generate the missing evidence for this candidate in the selected evidence directory.",
            )
            continue
        try:
            observed_files.append(
                (safe_path(base, name), hashlib.sha256(raw.encode()).hexdigest())
            )
            data = strict_json(raw)
            if not isinstance(data, dict):
                raise TypeError()
            if "release_authorized" in data and data["release_authorized"] is not False:
                raise ValueError()
            metadata, observed, passed = {}, None, False
            if entry["kind"] == "browser":
                metadata, observed, passed = browser_metadata(data)
                if "source_sha256" in data:
                    matched = bool(data["source_sha256"])
                    for source, expected in data["source_sha256"].items():
                        actual = hashlib.sha256(
                            safe_path(root, source).read_bytes()
                        ).hexdigest()
                        matched = (
                            matched
                            and bool(DIGEST.fullmatch(expected))
                            and actual == expected
                        )
                    check(
                        f"evidence.{label}.sources",
                        "current_evidence",
                        matched,
                        "Rerun browser evidence after harness/source changes.",
                    )
            elif entry["kind"] == "startup":
                if "runs" in data and "base_revision" in data:
                    cases = data["runs"]["after"]["process_cases"]
                    # Legacy comparison remains readable, but is not candidate/time-bound evidence.
                    passed = len(cases) == 4
                    hashes = data["runtime_source_sha256"]["after"]
                else:
                    if data["contract"] != "local-readiness-profile-v1":
                        raise ValueError()
                    metadata = {
                        "candidate_sha": data.get("candidate_sha"),
                        "repository_clean": data.get("dirty_worktree") is False,
                    }
                    observed = data.get("started_at")
                    try:
                        ordered = (
                            instant(observed)
                            <= instant(data.get("generated_at"))
                            <= started
                        )
                    except (ValueError, TypeError):
                        ordered = False
                    check(
                        f"evidence.{label}.finish_time",
                        "current_evidence",
                        ordered,
                        "Use real ordered start/finish timestamps; future or missing times do not count.",
                    )
                    cases = data["process_cases"]
                    hashes = data["measured_source_sha256"]
                    passed = {c["case"] for c in cases} == {
                        "test-1",
                        "test-4",
                        "preview-1",
                        "preview-4",
                    } and len(cases) == 4
                    for case in cases:
                        passed = passed and len(case["warm_sequential"]) == 3
                        expected_cold = int(case["case"].rsplit("-", 1)[1])
                        passed = (
                            passed
                            and sum(
                                r.get("path") == "/api/v1/ready"
                                for r in case["first_requests"]["requests"]
                            )
                            == expected_cold
                        )
                        passed = (
                            passed
                            and sum(
                                r.get("path") == "/api/v1/ready"
                                for r in case["warm_concurrent"]["requests"]
                            )
                            == 4
                        )
                        for batch in [
                            case["first_requests"],
                            *case["warm_sequential"],
                            case["warm_concurrent"],
                        ]:
                            passed = (
                                passed
                                and bool(batch["requests"])
                                and all(
                                    r.get("http_status") == 200
                                    and r.get("request_id_matches") is True
                                    for r in batch["requests"]
                                )
                            )
                for filename in ("main.py", "course_catalogue.py", "content_sync.py"):
                    expected = hashes[filename]
                    actual = hashlib.sha256(
                        safe_path(
                            root, "services/learning_api/src/learning_api/" + filename
                        ).read_bytes()
                    ).hexdigest()
                    check(
                        f"evidence.{label}.source.{filename}",
                        "current_evidence",
                        bool(DIGEST.fullmatch(expected)) and expected == actual,
                        "Rerun profiling after source changes; do not edit historical fingerprints.",
                    )
            elif entry["kind"] == "launch":
                if (
                    data["schema_version"] != "2.0.0"
                    or data["kind"] != "launch_readiness_planning_report"
                ):
                    raise ValueError()
                metadata = {
                    "candidate_sha": data.get("candidate_commit"),
                    "repository_clean": data.get("repository_clean"),
                }
                observed = data.get("generated_at")
                passed = data["release_authorized"] is False and data["status"] in {
                    "blocked",
                    "source_checks_passed",
                }
                passed = (
                    passed
                    and data["commit"] == metadata["candidate_sha"]
                    and isinstance(data["checks"], list)
                    and bool(data["checks"])
                )
                passed = passed and set(data["blockers"]) == {
                    c["id"] for c in data["checks"] if c["status"] != "pass"
                }
                by_id = {c["id"]: c["status"] for c in data["checks"]}
                passed = (
                    passed
                    and len(by_id) == len(data["checks"])
                    and all(
                        value in {"pass", "blocked", "unverified"}
                        for value in by_id.values()
                    )
                )
                check(
                    f"evidence.{label}.runtime_identity",
                    "current_evidence",
                    all(
                        by_id.get(key) == "pass"
                        for key in (
                            "candidate.exact_commit",
                            "candidate.stable_snapshot",
                            "candidate.fresh_observations",
                            "candidate.api_identity",
                        )
                    ),
                    "Collect successful exact-candidate/runtime identity observations; academic blockers may remain.",
                )
                expected = data["content_fingerprint"]
                actual = content_fingerprint(root)
                check(
                    f"evidence.{label}.content",
                    "current_evidence",
                    expected.get("sha256") == actual["sha256"]
                    and expected.get("file_count") == actual["file_count"],
                    "Regenerate launch observations after authored content changes.",
                )
                database = data["observations"].get("database", {})
                probes = data["observations"].get("api", {}).get("observations")
                api_fresh = (
                    isinstance(probes, list)
                    and len(probes) == 2
                    and all(isinstance(p, dict) for p in probes)
                    and {p.get("endpoint") for p in probes} == {"health", "ready"}
                    and all(
                        fresh_observation(p.get(field), started, age_limit)
                        for p in probes
                        for field in ("observed_at", "server_date")
                    )
                )
                for component, fresh in (
                    (
                        "database",
                        fresh_observation(
                            database.get("observed_at"), started, age_limit
                        ),
                    ),
                    ("api", api_fresh),
                ):
                    check(
                        f"evidence.{label}.{component}",
                        "current_evidence",
                        fresh,
                        "Collect fresh explicit database/API observations, not a source-only report.",
                    )
            else:
                raise ValueError()
            check(
                f"evidence.{label}.format",
                "format",
                True,
                "Use the supported machine-readable producer output.",
                sha256=hashlib.sha256(raw.encode()).hexdigest(),
            )
            check(
                f"evidence.{label}.result",
                "current_evidence",
                passed,
                "Investigate failed/skipped/incomplete evidence; a blocked planning report can still be honest evidence.",
            )
            check(
                f"evidence.{label}.candidate",
                "current_evidence",
                bool(SHA.fullmatch(metadata.get("candidate_sha") or ""))
                and metadata["candidate_sha"] == candidate
                and metadata.get("repository_clean") is True,
                "Rerun on the exact clean candidate; legacy/dirty/mismatched reports do not count.",
            )
            try:
                fresh = 0 <= (started - instant(observed)).total_seconds() <= age_limit
            except (ValueError, TypeError):
                fresh = False
            check(
                f"evidence.{label}.freshness",
                "current_evidence",
                fresh,
                "Collect a new timestamped observation within the registry age limit; never touch/re-date old reports.",
            )
        except (ValueError, TypeError, KeyError, AttributeError, OSError, RuntimeError):
            check(
                f"evidence.{label}.format",
                "format",
                False,
                "Restore/regenerate valid producer JSON; raw errors/payloads are omitted.",
            )
    stable = True
    for path, digest in observed_files:
        try:
            stable = (
                stable
                and hashlib.sha256(read_text(path).encode()).hexdigest() == digest
            )
        except (OSError, ValueError, UnicodeError):
            stable = False
    check(
        "evidence.stable_files",
        "current_evidence",
        stable,
        "Keep artifact bytes stable throughout collection.",
    )
    check(
        "candidate.stable_checkout",
        "candidate",
        initial == probe(root),
        "Keep HEAD and checkout state stable during the audit.",
    )
    blockers = [c["id"] for c in checks if c["status"] != "pass"]
    return {
        "contract": "restart-evidence-check-v1",
        "generated_at": clock().isoformat(),
        "candidate_sha": candidate,
        "status": "blocked" if blockers else "evidence_consistent",
        "restart_evidence_ready": not blockers,
        "release_authorized": False,
        "checks": checks,
        "blockers": blockers,
        "external_links_unverified": external,
        "limits": "Offline local links and declared artifact consistency only; no attestation, human approval, network checks or release authorization.",
    }


def markdown(report):
    lines = [
        "# Restart evidence check",
        "",
        f"Status: **{report['status']}**",
        f"Candidate: `{report['candidate_sha']}`",
        "Release authorised: **false**",
        "",
        "| Check | Status | Action |",
        "| --- | --- | --- |",
    ]
    lines += [
        f"| {c['id'].replace('|', '/')} | {c['status']} | {c['next_action']} |"
        for c in report["checks"]
    ]
    return "\n".join(lines) + "\n"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--candidate-sha")
    parser.add_argument("--evidence-dir", type=Path)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument(
        "--fail-on",
        choices=("all", "structural"),
        default="all",
        help="CI may gate structure only; report readiness still includes every blocker.",
    )
    args = parser.parse_args(argv)
    try:
        if args.output_dir.resolve().is_relative_to(ROOT.resolve()):
            raise ValueError("Write reports outside the checkout")
        registry = strict_json(
            read_text(safe_path(ROOT, "docs/plan/RESTART_EVIDENCE_MANIFEST.json"))
        )
        report = audit(
            ROOT, registry, candidate=args.candidate_sha, evidence_dir=args.evidence_dir
        )
        args.output_dir.mkdir(mode=0o700, parents=True, exist_ok=False)
        for name, body in (
            ("report.json", json.dumps(report, indent=2) + "\n"),
            ("report.md", markdown(report)),
        ):
            descriptor = os.open(
                args.output_dir / name, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600
            )
            with os.fdopen(descriptor, "w", encoding="utf-8") as file:
                file.write(body)
        print(
            json.dumps(
                {
                    "status": report["status"],
                    "blockers": len(report["blockers"]),
                    "restart_evidence_ready": report["restart_evidence_ready"],
                    "release_authorized": False,
                    "exit_policy": args.fail_on,
                }
            )
        )
        failing = [
            c
            for c in report["checks"]
            if c["status"] != "pass"
            and (args.fail_on == "all" or c["category"] in STRUCTURAL)
        ]
        return 1 if failing else 0
    except (
        OSError,
        ValueError,
        TypeError,
        LookupError,
        AttributeError,
        subprocess.SubprocessError,
        RuntimeError,
    ) as error:
        print(
            json.dumps(
                {
                    "status": "blocked",
                    "error_type": type(error).__name__,
                    "restart_evidence_ready": False,
                    "release_authorized": False,
                }
            )
        )
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
