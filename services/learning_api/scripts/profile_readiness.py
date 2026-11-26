"""Profile local cold/warm/concurrent readiness; writes no source/database state."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import socket
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

from psycopg.conninfo import conninfo_to_dict

ROOT = Path(__file__).resolve().parents[3]
CASES = ("test-1", "test-4", "preview-1", "preview-4")


def local_database(value):
    info = conninfo_to_dict(value)
    if info.get("host") not in {"127.0.0.1", "::1", "localhost"} or info.get("hostaddr") not in {
        None,
        "127.0.0.1",
        "::1",
    }:
        raise ValueError("Use a loopback synthetic disposable database")
    return value


def worker(case, database_url):
    """Each worker is a new process: no cached catalogue from another scenario."""
    import httpx
    import uvicorn

    began = time.perf_counter()
    from learning_api import content_sync, course_catalogue, main
    from learning_api.config import Settings

    import_ms = (time.perf_counter() - began) * 1000
    counters = {}
    lock = threading.Lock()

    def instrument(module, name):
        original = getattr(module, name)
        key = f"{module.__name__.rsplit('.', 1)[-1]}.{name}"

        def measured(*args, **kwargs):
            start = time.perf_counter()
            try:
                return original(*args, **kwargs)
            finally:
                with lock:
                    row = counters.setdefault(key, {"calls": 0, "summed_ms": 0})
                    row["calls"] += 1
                    row["summed_ms"] += (time.perf_counter() - start) * 1000

        setattr(module, name, measured)

    for name in ("validate_course", "validate_english_foundation"):
        instrument(course_catalogue, name)
    for name in (
        "course_content_hash",
        "lesson_content_hash",
        "content_hash",
        "english_question_content_hash",
        "check_content",
    ):
        instrument(content_sync, name)
    # main imported the function itself; its body still calls the instrumented check_content.
    mode, count = case.split("-")
    began = time.perf_counter()
    app = main.create_app(
        Settings(
            environment=mode,
            cors_origins=("http://localhost:3000",),
            log_level="ERROR",
            database_url=database_url,
            allow_draft_content=True,
            repository_root=ROOT,
        )
    )
    create_ms = (time.perf_counter() - began) * 1000
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, log_level="error", access_log=False, lifespan="on"))
    thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
    began = time.perf_counter()
    thread.start()
    try:
        deadline = time.monotonic() + 60
        while not server.started:
            if not thread.is_alive() or time.monotonic() > deadline:
                raise RuntimeError("Local startup did not complete")
            time.sleep(0.005)
        startup_ms = (time.perf_counter() - began) * 1000
        with lock:
            startup_counts = json.loads(json.dumps(counters))

        def batch(concurrency, *, health=False):
            paths = ["/api/v1/ready"] * concurrency + (["/api/v1/health"] if health else [])
            barrier = threading.Barrier(len(paths))

            def request(entry):
                index, path = entry
                with httpx.Client(trust_env=False, timeout=5) as client:
                    request_id = f"profile-{case}-{index}-{time.monotonic_ns()}"
                    barrier.wait(timeout=10)
                    start = time.perf_counter()
                    try:
                        response = client.get(
                            f"http://127.0.0.1:{port}{path}", headers={"X-Request-ID": request_id}
                        )
                        body = response.json()
                        return {
                            "path": path,
                            "elapsed_ms": round((time.perf_counter() - start) * 1000, 2),
                            "http_status": response.status_code,
                            "request_id_matches": body.get("request_id") == request_id,
                            "code": body.get("error", {}).get("code"),
                            "dependencies": body.get("dependencies"),
                        }
                    except httpx.HTTPError as error:
                        return {
                            "path": path,
                            "elapsed_ms": round((time.perf_counter() - start) * 1000, 2),
                            "error_type": type(error).__name__,
                        }

            with ThreadPoolExecutor(max_workers=len(paths)) as pool:
                rows = list(pool.map(request, enumerate(paths)))
            # Timed-out clients do not mean the sync handler has finished. Drain it before warm probes.
            deadline = time.monotonic() + 60
            while server.server_state.tasks:
                if time.monotonic() > deadline:
                    raise RuntimeError("Local request handlers did not drain")
                time.sleep(0.01)
            with lock:
                return {"requests": rows, "cumulative_work": json.loads(json.dumps(counters))}

        cold = batch(int(count), health=True)
        warm = [batch(1) for _ in range(3)]
        concurrent = batch(4, health=True)
        return {
            "case": case,
            "environment": mode,
            "cold_concurrency": int(count),
            "import_ms": round(import_ms, 2),
            "create_app_ms": round(create_ms, 2),
            "startup_until_accepting_ms": round(startup_ms, 2),
            "startup_work": startup_counts,
            "first_requests": cold,
            "warm_sequential": warm,
            "warm_concurrent": concurrent,
        }
    finally:
        server.should_exit = True
        thread.join(timeout=60)
        sock.close()
        if thread.is_alive():
            raise RuntimeError("Local profiling server failed to stop")


def collection_identity():
    def git(*args):
        return subprocess.run(
            ["git", *args], cwd=ROOT, capture_output=True, text=True, check=True
        ).stdout.strip()

    return (
        git("rev-parse", "HEAD"),
        bool(git("status", "--porcelain", "--untracked-files=all")),
        {
            name: hashlib.sha256(
                (ROOT / "services/learning_api/src/learning_api" / name).read_bytes()
            ).hexdigest()
            for name in ("main.py", "course_catalogue.py", "content_sync.py")
        },
    )


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database-env", required=True)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--worker", choices=CASES, help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    try:
        if not args.database_env.isidentifier() or not os.getenv(args.database_env):
            raise ValueError("Select an explicit database environment variable")
        url = local_database(os.environ[args.database_env])
        if args.worker:
            print(json.dumps(worker(args.worker, url), sort_keys=True))
            return 0
        if args.output is None:
            parser.error("--output is required")
        if args.output.exists():
            raise ValueError("Choose a new private output file")
        started = datetime.now(UTC)
        before = collection_identity()
        cases = []
        for case in CASES:
            process = subprocess.run(
                [
                    sys.executable,
                    str(Path(__file__).resolve()),
                    "--database-env",
                    args.database_env,
                    "--worker",
                    case,
                ],
                env=os.environ.copy(),
                cwd=ROOT,
                capture_output=True,
                text=True,
                timeout=120,
            )
            if process.returncode:
                raise RuntimeError("Local profiling worker failed")
            cases.append(json.loads(process.stdout))
        after = collection_identity()
        if before != after:
            raise RuntimeError("Candidate/source changed during profiling")
        revision, dirty, hashes = after
        report = {
            "contract": "local-readiness-profile-v1",
            "candidate_sha": revision,
            "started_at": started.isoformat(),
            "generated_at": datetime.now(UTC).isoformat(),
            "base_revision": revision,
            "dirty_worktree": dirty,
            "measured_source_sha256": hashes,
            "python": sys.version.split()[0],
            "process_cases": cases,
            "client_timeout_seconds": 5,
            "release_authorized": False,
            "scope": "Synthetic loopback, one API process per case; process-cold with OS filesystem cache uncontrolled.",
            "timing_note": "Instrumented wall time; nested/concurrent summed_ms is not exclusive CPU time.",
        }
        descriptor = os.open(args.output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, "w", encoding="utf-8") as output:
            output.write(json.dumps(report, indent=2, sort_keys=True) + "\n")
        print(json.dumps({"status": "observed", "cases": len(cases), "release_authorized": False}))
        return 0
    except Exception as error:
        print(
            json.dumps(
                {
                    "status": "blocked",
                    "error_type": type(error).__name__,
                    "release_authorized": False,
                }
            )
        )
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
