#!/usr/bin/env python3
"""Simulate many students practising at once and report latency per endpoint.

Laptop tool. By default everything is local: a local API (http://127.0.0.1:8000) started with
ASEAN_ACADEMY_ENV=test and ASEAN_ACADEMY_E2E_AUTH_SECRET, a disposable local database, and
load-test learners whose emails end in @loadtest.invalid. See docs/plan/operations/LOAD_TEST.md.

    load_test.py seed-local --database-url postgresql://...@127.0.0.1/... --students 100
    load_test.py run --students 100 --duration 300 [--fast]
    load_test.py cleanup-local --database-url postgresql://...@127.0.0.1/...

A hosted target needs --i-understand-this-hits-a-shared-database on every command, and accounts
made with setup-hosted (Supabase Admin API + an admin token for invitations), removed again with
cleanup-hosted.
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import math
import os
import random
import re
import sys
import time
import uuid
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlsplit

import httpx
import jwt

LOCAL_TARGET = "http://127.0.0.1:8000"
EMAIL_DOMAIN = "loadtest.invalid"
ID_NAMESPACE = uuid.UUID("6c6f6164-7465-7374-0000-000000000000")
COURSE_KEY = "g3-sec1-math"
LESSON_PATTERN = re.compile(r"^[ngs][0-9]+-lesson-[0-9]{2,3}$")
REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
HOSTED_FLAG = "--i-understand-this-hits-a-shared-database"


# ---------------------------------------------------------------- accounts


def learner_id(index: int) -> str:
    return str(uuid.uuid5(ID_NAMESPACE, f"load-learner-{index}"))


def learner_email(index: int) -> str:
    return f"load-{index:04d}@{EMAIL_DOMAIN}"


def invitation_code(index: int) -> str:
    return f"load-test-invitation-{index:04d}-2026"


def local_token(secret: str, index: int, *, sub: str | None = None, email: str | None = None) -> str:
    now = int(time.time())
    payload = {"sub": sub or learner_id(index), "email": email or learner_email(index), "role": "authenticated",
               "aud": "authenticated", "iss": "asean-academy-e2e", "iat": now, "exp": now + 6 * 3600}
    return jwt.encode(payload, secret, algorithm="HS256")


def is_local(url: str) -> bool:
    return (urlsplit(url).hostname or "") in {"127.0.0.1", "localhost", "::1"}


def require_hosted_consent(args, url: str) -> None:
    if not is_local(url) and not args.i_understand_this_hits_a_shared_database:
        raise SystemExit(f"{url} is not local. Add {HOSTED_FLAG} only for the testing site.")


def e2e_secret() -> str:
    secret = os.getenv("ASEAN_ACADEMY_E2E_AUTH_SECRET", "")
    if len(secret) < 32:
        raise SystemExit("Set ASEAN_ACADEMY_E2E_AUTH_SECRET (32+ characters) to the local API's value.")
    return secret


# ---------------------------------------------------------------- local seeding


def seed_local(args) -> None:
    import psycopg

    if not is_local(args.database_url) or not is_local(args.target):
        raise SystemExit("seed-local only writes to a local database and a local API.")
    secret = e2e_secret()
    with psycopg.connect(args.database_url) as connection:
        version = connection.execute(
            """select versions.id from course_versions versions join courses on courses.id = versions.course_id
               where courses.course_key = %s and versions.is_current""", (COURSE_KEY,)).fetchone()
        if version is None:
            raise SystemExit("Import the course catalogue first (question-bank course-import-db).")
        connection.execute("insert into auth.users(id, email) values (%s, %s) on conflict do nothing",
                           (ADMIN_ID, ADMIN_EMAIL))
        connection.execute("""insert into profiles(id, email, display_name, role)
                              values (%s, %s, 'Load Test Admin', 'academic_admin') on conflict do nothing""",
                           (ADMIN_ID, ADMIN_EMAIL))
        for index in range(args.students):
            connection.execute("insert into auth.users(id, email) values (%s, %s) on conflict do nothing",
                               (learner_id(index), learner_email(index)))
            connection.execute(
                """insert into beta_invitations(token_sha256, email, course_version_id, max_uses, expires_at,
                                                participant)
                   select %s, %s, %s, 1, now() + interval '30 days', 'adult'
                   where not exists (select 1 from beta_invitations where token_sha256 = %s)""",
                (hashlib.sha256(invitation_code(index).encode()).hexdigest(), learner_email(index),
                 version[0], hashlib.sha256(invitation_code(index).encode()).hexdigest()))
    accepted = 0
    with httpx.Client(base_url=args.target, timeout=30) as client, psycopg.connect(
            args.database_url, autocommit=True) as connection:
        for index in range(args.students):
            # Local only: the per-IP onboarding limit (60 per 15 minutes) would stop a seed of 100.
            connection.execute("delete from api_rate_limit_counters where policy_key like 'onboarding%%'")
            response = client.post("/api/v1/onboarding/accept-invitation",
                                   headers={"Authorization": f"Bearer {local_token(secret, index)}"},
                                   json={"invitation_code": invitation_code(index),
                                         "display_name": f"Load Test {index:04d}"})
            if response.status_code == 200:
                accepted += 1
            elif response.status_code != 409:  # 409: already accepted on an earlier seed
                raise SystemExit(f"accept-invitation failed for learner {index}: {response.status_code} "
                                 f"{response.text[:200]}")
    print(f"seeded {args.students} load-test learners ({accepted} newly enrolled)")


ADMIN_ID = str(uuid.uuid5(ID_NAMESPACE, "load-admin"))
ADMIN_EMAIL = f"load-admin@{EMAIL_DOMAIN}"


def erase_load_test_students(client: httpx.Client, admin_token: str, before_each=None) -> tuple[int, int]:
    """Delete every @loadtest.invalid student through the admin account-deletion flow.

    Attempts and audit records are protected by database rules, so this uses the same reviewed
    path staff use (preview, then execute), which also leaves the deletion audit trail.
    """
    headers = {"Authorization": f"Bearer {admin_token}"}
    deleted = failed = 0
    while True:
        listing = _paced(client, "GET", "/api/v1/admin/students", headers=headers,
                         params={"search": EMAIL_DOMAIN, "limit": 100, "offset": failed})
        listing.raise_for_status()
        students = [s for s in listing.json()["students"] if s["email"].endswith(f"@{EMAIL_DOMAIN}")]
        if not students:
            return deleted, failed
        for student in students:
            base = f"/api/v1/admin/students/{student['learner_id']}/deletion"
            if before_each:
                before_each()
            preview = _paced(client, "POST", f"{base}/preview", headers=headers)
            if before_each:
                before_each()
            done = preview.status_code == 200 and _paced(
                client, "POST", f"{base}/execute", headers=headers,
                json={"preview_token": preview.json()["preview_token"], "confirmation_email": student["email"],
                      "reason": "Remove a load-test account after a load test."}).status_code == 200
            deleted, failed = (deleted + 1, failed) if done else (deleted, failed + 1)


def cleanup_local(args) -> None:
    import psycopg

    if not is_local(args.database_url) or not is_local(args.target):
        raise SystemExit("cleanup-local only touches a local database; use cleanup-hosted otherwise.")
    token = local_token(e2e_secret(), 0, sub=ADMIN_ID, email=ADMIN_EMAIL)
    with psycopg.connect(args.database_url, autocommit=True) as connection, httpx.Client(
            base_url=args.target, timeout=60) as client:
        def reset_admin_limit():  # local only: admin writes are limited to 30 per 10 minutes
            connection.execute("delete from api_rate_limit_counters where policy_key = 'admin_write'")
        deleted, failed = erase_load_test_students(client, token, reset_admin_limit)
    print(f"deleted {deleted} load-test learners; {failed} failed")


# ---------------------------------------------------------------- hosted accounts


def _supabase(args) -> tuple[str, str, str]:
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    service = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    anon = os.getenv("SUPABASE_ANON_KEY", "")
    if not (url and service and anon):
        raise SystemExit("Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY for the testing project.")
    return url, service, anon


def _paced(client: httpx.Client, method: str, url: str, **kwargs) -> httpx.Response:
    """Retry on 429, waiting for the window the API names (onboarding and admin writes are limited)."""
    for _ in range(40):
        response = client.request(method, url, **kwargs)
        if response.status_code != 429:
            return response
        wait = float(response.headers.get("retry-after") or 60)
        print(f"rate limited; waiting {wait:.0f}s", file=sys.stderr)
        time.sleep(min(wait, 900))
    return response


def setup_hosted(args) -> None:
    require_hosted_consent(args, args.target)
    password, admin_token = os.getenv("LOAD_TEST_PASSWORD", ""), os.getenv("LOAD_TEST_ADMIN_TOKEN", "")
    if len(password) < 12 or not admin_token:
        raise SystemExit("Set LOAD_TEST_PASSWORD (12+ characters) and LOAD_TEST_ADMIN_TOKEN (an admin's access token).")
    supabase, service, anon = _supabase(args)
    service_headers = {"apikey": service, "Authorization": f"Bearer {service}"}
    tokens = {}
    with httpx.Client(timeout=30) as client:
        for index in range(args.students):
            email = learner_email(index)
            made = client.post(f"{supabase}/auth/v1/admin/users", headers=service_headers,
                               json={"email": email, "password": password, "email_confirm": True,
                                     "user_metadata": {"load_test": True}})
            if made.status_code not in (200, 201, 422):  # 422: the account exists already
                raise SystemExit(f"could not create {email}: {made.status_code}")
            token = _sign_in(client, supabase, anon, email, password)
            invitation = _paced(client, "POST", f"{args.target}/api/v1/admin/invitations",
                                headers={"Authorization": f"Bearer {admin_token}"},
                                json={"participant": "adult", "email": email, "course_key": COURSE_KEY,
                                      "expires_days": 7, "free_beta": True})
            # A learner from an earlier run is already enrolled, so the API refuses a new invitation.
            joined = invitation.status_code == 409 and (
                invitation.json().get("error", {}).get("code") == "invitation_already_joined"
            )
            if invitation.status_code not in (200, 201) and not joined:
                raise SystemExit(f"invitation for {email} failed: {invitation.status_code}")
            if not joined:
                accepted = _paced(client, "POST", f"{args.target}/api/v1/onboarding/accept-invitation",
                                  headers={"Authorization": f"Bearer {token}"},
                                  json={"invitation_code": invitation.json()["invitation_code"],
                                        "display_name": f"Load Test {index:04d}"})
                if accepted.status_code not in (200, 409):
                    raise SystemExit(f"accept for {email} failed: {accepted.status_code}")
            tokens[str(index)] = token
            print(f"ready {index + 1}/{args.students}", file=sys.stderr)
    _write_tokens(args.tokens_file, tokens)


def _sign_in(client: httpx.Client, supabase: str, anon: str, email: str, password: str) -> str:
    response = _paced(client, "POST", f"{supabase}/auth/v1/token?grant_type=password",
                      headers={"apikey": anon}, json={"email": email, "password": password})
    if response.status_code != 200:
        raise SystemExit(f"sign-in failed for {email}: {response.status_code}")
    return response.json()["access_token"]


def hosted_tokens(args) -> None:
    require_hosted_consent(args, args.target)
    password = os.getenv("LOAD_TEST_PASSWORD", "")
    supabase, _service, anon = _supabase(args)
    with httpx.Client(timeout=30) as client:
        tokens = {str(index): _sign_in(client, supabase, anon, learner_email(index), password)
                  for index in range(args.students)}
    _write_tokens(args.tokens_file, tokens)


def _write_tokens(path: str, tokens: dict) -> None:
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w") as handle:
        json.dump(tokens, handle)
    print(f"wrote {len(tokens)} access tokens to {path} (valid about an hour; keep private)")


def cleanup_hosted(args) -> None:
    require_hosted_consent(args, args.target)
    admin_token = os.getenv("LOAD_TEST_ADMIN_TOKEN", "")
    if not admin_token:
        raise SystemExit("Set LOAD_TEST_ADMIN_TOKEN (an academic admin's access token).")
    with httpx.Client(base_url=args.target, timeout=60) as client:
        deleted, failed = erase_load_test_students(client, admin_token)
    print(f"deleted {deleted} load-test accounts; {failed} could not be deleted (check Admin > Students)")


# ---------------------------------------------------------------- the simulation


@dataclass
class Stats:
    latencies: dict[str, list[float]] = field(default_factory=lambda: defaultdict(list))
    statuses: dict[str, Counter] = field(default_factory=lambda: defaultdict(Counter))
    transport_errors: Counter = field(default_factory=Counter)

    def record(self, name: str, status: int | None, seconds: float) -> None:
        self.latencies[name].append(seconds * 1000)
        self.statuses[name][status or "transport"] += 1


def percentile(values: list[float], fraction: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    return ordered[max(0, math.ceil(fraction * len(ordered)) - 1)]


class Student:
    def __init__(self, index: int, token: str, client: httpx.AsyncClient, stats: Stats, args, answers: dict):
        self.index, self.client, self.stats, self.args, self.answers = index, client, stats, args, answers
        self.headers = {"Authorization": f"Bearer {token}"}
        self.random = random.Random(args.seed * 1000 + index)
        self.lessons: list[str] = []

    async def call(self, name: str, method: str, path: str, **kwargs) -> httpx.Response | None:
        headers = {**self.headers, **kwargs.pop("headers", {})}
        started = time.perf_counter()
        try:
            response = await self.client.request(method, path, headers=headers, **kwargs)
        except httpx.HTTPError as error:
            self.stats.record(name, None, time.perf_counter() - started)
            self.stats.transport_errors[type(error).__name__] += 1
            return None
        self.stats.record(name, response.status_code, time.perf_counter() - started)
        return response

    async def think(self, low: float | None = None, high: float | None = None) -> None:
        await asyncio.sleep(self.random.uniform(low or self.args.think_min, high or self.args.think_max))

    async def run(self, deadline: float) -> None:
        await asyncio.sleep(self.random.uniform(0, self.args.ramp_up))  # students arrive over time
        await self.call("GET /me", "GET", "/api/v1/me")
        await self.call("GET /learning-home", "GET", "/api/v1/learning-home")
        course = await self.call("GET /courses/{key}/map", "GET", f"/api/v1/courses/{COURSE_KEY}/map")
        if course is not None and course.status_code == 200:
            self.lessons = sorted(set(_lesson_keys(course.json())))[: self.args.lesson_pool]
        while time.monotonic() < deadline:
            await self.practice(deadline)
            if self.random.random() < 0.5:
                await self.call("GET /progress", "GET", "/api/v1/progress")
            await self.think()

    async def practice(self, deadline: float) -> None:
        # Like the app: the home page names the next step (resume a session or start a lesson).
        home = await self.call("GET /learning-home", "GET", "/api/v1/learning-home")
        action = (home.json().get("next_action") or {}) if home is not None and home.status_code == 200 else {}
        session_id = action.get("session_id")
        if not session_id:
            body = {"mode": "guided_practice", "question_count": self.args.questions_per_session}
            if action.get("type") in {"start_checkpoint", "resume_checkpoint"} and action.get("unit_key"):
                body = {"mode": "checkpoint", "unit_key": action["unit_key"]}
            elif action.get("type") == "retry_practice" and action.get("lesson_key"):
                body.update(mode="retry_review", lesson_key=action["lesson_key"])
            elif lesson := action.get("lesson_key") or (self.random.choice(self.lessons) if self.lessons else None):
                body["lesson_key"] = lesson
            created = await self.call("POST /practice-sessions", "POST", "/api/v1/practice-sessions",
                                      headers={"Idempotency-Key": str(uuid.uuid4())}, json=body)
            if created is None or created.status_code not in (200, 201):
                await self.think()
                return
            session_id = created.json()["session_id"]
        while time.monotonic() < deadline:
            current = await self.call("GET /practice-sessions/{id}/next", "GET",
                                      f"/api/v1/practice-sessions/{session_id}/next")
            if current is None or current.status_code != 200:
                return
            data = current.json()
            question = data.get("question")
            if not question:
                return  # session finished
            key, attempts = question["stable_key"], data.get("attempt_count") or 0
            await self.think()
            if self.random.random() < self.args.hint_rate:
                stage = (data.get("highest_hint_stage") or 0) + 1
                if stage <= 2:
                    await self.call("POST /practice-sessions/{id}/questions/{key}/hints/{stage}", "POST",
                                    f"/api/v1/practice-sessions/{session_id}/questions/{key}/hints/{stage}")
                    await self.think(1, max(2, self.args.think_max / 3))
            if attempts >= 1 and self.random.random() < self.args.give_up_rate:
                await self.call("POST /practice-sessions/{id}/questions/{key}/give-up", "POST",
                                f"/api/v1/practice-sessions/{session_id}/questions/{key}/give-up")
                await self.think(1, max(2, self.args.think_max / 3))
                continue
            attempt = await self.call(
                "POST /attempts", "POST", "/api/v1/attempts", headers={"Idempotency-Key": str(uuid.uuid4())},
                json={"session_id": session_id, "question_key": key, "question_revision": question["revision"],
                      "answers": self.answer(question)})
            if attempt is None or attempt.status_code != 200:
                return

    def answer(self, question: dict) -> dict:
        known = self.answers.get(question["stable_key"])
        if known and self.random.random() < self.args.correct_rate:
            return known
        return {str(part.get("position", i + 1)): str(self.random.randint(0, 99))
                for i, part in enumerate(question.get("parts") or [{"position": 1}])}


def _lesson_keys(value) -> list[str]:
    if isinstance(value, dict):
        return [key for item in value.values() for key in _lesson_keys(item)]
    if isinstance(value, list):
        return [key for item in value for key in _lesson_keys(item)]
    return [value] if isinstance(value, str) and LESSON_PATTERN.match(value) else []


def _local_answers() -> dict:
    """Correct answers from the question bank, when it is importable (local runs only)."""
    try:
        from question_bank.practice import solution_for
        from question_bank.validation import validate_bank
    except ImportError:
        return {}
    answers = {}
    for folder in sorted((REPOSITORY_ROOT / "backend_resources/question_bank/g3_math/secondary_1").glob("*/v1")):
        try:
            for item in validate_bank(folder).questions:
                answers[item.stable_key] = {str(part["position"]): part["canonical_answer"]
                                            for part in solution_for(item)["parts"]}
        except Exception:  # noqa: BLE001 - a draft folder that does not validate just means wrong answers
            continue
    return answers


async def simulate(args) -> None:
    require_hosted_consent(args, args.target)
    if args.tokens_file:
        tokens = json.loads(Path(args.tokens_file).read_text())
        token_for = [tokens[str(index)] for index in range(args.students)]
    elif is_local(args.target):
        secret = e2e_secret()
        token_for = [local_token(secret, index) for index in range(args.students)]
    else:
        raise SystemExit("A hosted run needs --tokens-file from setup-hosted or hosted-tokens.")
    answers = _local_answers() if is_local(args.target) else {}
    stats = Stats()
    limits = httpx.Limits(max_connections=args.students, max_keepalive_connections=args.students)
    async with httpx.AsyncClient(base_url=args.target, timeout=args.timeout, limits=limits,
                                 headers={"User-Agent": "nextscholar-load-test/1"}) as client:
        # Untimed warm-up. A test-mode API loads the content reports (about 6 s) on its first
        # learner request; hosted APIs do it at start-up, so timing it would skew p95 locally.
        try:
            await client.get("/api/v1/learning-home", headers={"Authorization": f"Bearer {token_for[0]}"},
                             timeout=max(args.timeout, 60))
        except httpx.HTTPError:
            pass
        started = time.monotonic()
        deadline = started + args.duration
        students = [Student(i, token_for[i], client, stats, args, answers) for i in range(args.students)]
        await asyncio.gather(*(student.run(deadline) for student in students))
        elapsed = time.monotonic() - started
    report(stats, elapsed, args)


def report(stats: Stats, elapsed: float, args) -> None:
    total = sum(len(values) for values in stats.latencies.values())
    every = [value for values in stats.latencies.values() for value in values]
    errors = Counter()
    for counter in stats.statuses.values():
        errors.update({status: count for status, count in counter.items()
                       if status == "transport" or int(status) >= 400})
    print(f"\n{args.students} students, {elapsed:.0f}s, {total} requests, {total / elapsed:.1f} req/s")
    print(f"{'endpoint':58} {'count':>6} {'p50':>7} {'p95':>7} {'p99':>7} {'max':>7}  statuses")
    for name in sorted(stats.latencies):
        values = stats.latencies[name]
        statuses = " ".join(f"{status}:{count}" for status, count in sorted(stats.statuses[name].items(), key=str))
        print(f"{name:58} {len(values):6d} {percentile(values, .5):7.0f} {percentile(values, .95):7.0f} "
              f"{percentile(values, .99):7.0f} {max(values):7.0f}  {statuses}")
    print(f"{'ALL (ms)':58} {total:6d} {percentile(every, .5):7.0f} {percentile(every, .95):7.0f} "
          f"{percentile(every, .99):7.0f} {max(every or [0]):7.0f}")
    print("errors by status: " + (", ".join(f"{k}:{v}" for k, v in sorted(errors.items(), key=str)) or "none"))
    if stats.transport_errors:
        print("transport errors: " + ", ".join(f"{k}:{v}" for k, v in stats.transport_errors.items()))
    if args.json_out:
        Path(args.json_out).write_text(json.dumps({
            "students": args.students, "seconds": elapsed, "requests": total, "rps": total / elapsed,
            "p50": percentile(every, .5), "p95": percentile(every, .95), "p99": percentile(every, .99),
            "errors": {str(k): v for k, v in errors.items()},
            "endpoints": {name: {"count": len(v), "p50": percentile(v, .5), "p95": percentile(v, .95),
                                 "p99": percentile(v, .99),
                                 "statuses": {str(k): c for k, c in stats.statuses[name].items()}}
                          for name, v in stats.latencies.items()}}, indent=2))


# ---------------------------------------------------------------- command line


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)

    def common(sub):
        sub.add_argument("--target", default=LOCAL_TARGET, help="API origin (default: local)")
        sub.add_argument("--students", type=int, default=100)
        sub.add_argument(HOSTED_FLAG, action="store_true", dest="i_understand_this_hits_a_shared_database")
        return sub

    run = common(commands.add_parser("run", help="simulate students practising"))
    run.add_argument("--duration", type=float, default=300, help="seconds (default 300)")
    run.add_argument("--think-min", type=float, default=5.0)
    run.add_argument("--think-max", type=float, default=30.0)
    run.add_argument("--fast", action="store_true", help="0.5-3 s think time and 5 s ramp-up, for local runs")
    run.add_argument("--ramp-up", type=float, default=30.0, help="seconds over which students arrive")
    run.add_argument("--questions-per-session", type=int, default=5)
    run.add_argument("--lesson-pool", type=int, default=6, help="first N lessons of the course map")
    run.add_argument("--hint-rate", type=float, default=0.25)
    run.add_argument("--give-up-rate", type=float, default=0.15)
    run.add_argument("--correct-rate", type=float, default=0.6)
    run.add_argument("--timeout", type=float, default=30.0)
    run.add_argument("--seed", type=int, default=1)
    run.add_argument("--tokens-file", help="access tokens from setup-hosted or hosted-tokens")
    run.add_argument("--json-out", help="also write the summary as JSON")

    seed = common(commands.add_parser("seed-local", help="create and enrol local load-test learners"))
    seed.add_argument("--database-url", required=True)
    clean = common(commands.add_parser("cleanup-local", help="delete local load-test learners"))
    clean.add_argument("--database-url", required=True)
    for name, text in (("setup-hosted", "create and enrol load-test accounts on the testing site"),
                       ("hosted-tokens", "sign the load-test accounts in again (tokens last about an hour)")):
        sub = common(commands.add_parser(name, help=text))
        sub.add_argument("--tokens-file", default="load_test_tokens.json")
    common(commands.add_parser("cleanup-hosted", help="delete every @loadtest.invalid account"))

    args = parser.parse_args(argv)
    if args.command == "run":
        if args.fast:
            args.think_min, args.think_max, args.ramp_up = 0.5, 3.0, min(args.ramp_up, 5.0)
        asyncio.run(simulate(args))
    else:
        {"seed-local": seed_local, "cleanup-local": cleanup_local, "setup-hosted": setup_hosted,
         "hosted-tokens": hosted_tokens, "cleanup-hosted": cleanup_hosted}[args.command](args)


if __name__ == "__main__":
    main()
