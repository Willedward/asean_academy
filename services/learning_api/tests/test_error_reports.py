import json

from learning_api import error_reports
from learning_api.error_reports import init_error_reports, scrub_breadcrumb, scrub_event, scrub_url

ESSAY = "My name is Budi Santoso and I want to study in Singapore"


def _event() -> dict:
    return {
        "message": "Failed for budi@example.com on +62 812 3456 7890",
        "user": {"id": "learner-1", "email": "budi@example.com", "ip_address": "1.2.3.4"},
        "extra": {"essay": ESSAY},
        "server_name": "render-host",
        "request": {
            "url": "https://api.nextscholar.id/api/v1/payments?token=abc&utm_source=instagram",
            "method": "POST",
            "data": {"parent_name": "Ibu Sari", "child_email": "budi@example.com", "essay": ESSAY},
            "cookies": {"sb": "jwt"},
            "headers": {"Authorization": "Bearer secret-jwt", "Cookie": "sb=1"},
            "query_string": "token=abc&name=Budi",
            "env": {"REMOTE_ADDR": "1.2.3.4"},
        },
        "contexts": {"runtime": {"name": "CPython"}, "request_body": {"answer": "x = 7"}},
        "logentry": {
            "message": "essay %s for %s",
            "params": [ESSAY, "budi@example.com"],
            "formatted": "essay saved for budi@example.com",
        },
        "exception": {
            "values": [
                {
                    "type": "ValueError",
                    "value": "bad answer from budi@example.com",
                    "stacktrace": {
                        "frames": [
                            {"filename": "essay.py", "vars": {"essay": ESSAY, "answer": "x = 7"}}
                        ]
                    },
                }
            ]
        },
        "breadcrumbs": {
            "values": [
                {"category": "console", "message": ESSAY},
                {
                    "category": "httplib",
                    "data": {
                        "method": "POST",
                        "status_code": 500,
                        "url": "https://gemini.example/v1?key=SECRET&utm_medium=x",
                        "body": ESSAY,
                    },
                },
                {
                    "category": "query",
                    "message": "SELECT * FROM learners WHERE email = 'budi@example.com'",
                    "data": {"params": [ESSAY]},
                },
            ]
        },
    }


def test_scrub_event_removes_personal_data() -> None:
    clean = scrub_event(_event())
    text = json.dumps(clean)
    for secret in [
        "budi@example.com",
        "Budi Santoso",
        "Ibu Sari",
        "812 3456 7890",
        "x = 7",
        "secret-jwt",
        "SECRET",
        "token=abc",
        "1.2.3.4",
        "jwt",
    ]:
        assert secret not in text
    assert "user" not in clean and "extra" not in clean and "server_name" not in clean
    assert clean["request"] == {
        "url": "https://api.nextscholar.id/api/v1/payments?utm_source=instagram",
        "method": "POST",
    }
    assert list(clean["contexts"]) == ["runtime"]
    assert clean["logentry"] == {"message": "essay saved for [email]"}
    assert "vars" not in clean["exception"]["values"][0]["stacktrace"]["frames"][0]
    crumbs = clean["breadcrumbs"]["values"]
    assert [c["category"] for c in crumbs] == ["httplib", "query"]
    assert crumbs[0]["data"] == {
        "method": "POST",
        "status_code": 500,
        "url": "https://gemini.example/v1?utm_medium=x",
    }
    assert "data" not in crumbs[1]


def test_scrub_helpers() -> None:
    assert scrub_url("/api/v1/home?answer=7") == "/api/v1/home"
    assert scrub_url(None) is None
    assert scrub_breadcrumb({"category": "ui.click", "message": "x"}) is None


def test_off_without_dsn(monkeypatch) -> None:
    monkeypatch.delenv("SENTRY_DSN", raising=False)
    assert init_error_reports("preview", None) is False


def test_on_with_dsn_uses_strict_settings(monkeypatch) -> None:
    calls: dict = {}
    import sentry_sdk

    monkeypatch.setenv("SENTRY_DSN", "https://key@o1.ingest.sentry.io/1")
    monkeypatch.setenv("SENTRY_SAMPLE_RATE", "5")
    monkeypatch.setattr(sentry_sdk, "init", lambda **kwargs: calls.update(kwargs))
    assert init_error_reports("preview", "abc") is True
    assert calls["send_default_pii"] is False
    assert calls["include_local_variables"] is False
    assert calls["max_request_body_size"] == "never"
    assert calls["traces_sample_rate"] is None
    assert calls["sample_rate"] == 1.0
    assert calls["before_send"] is error_reports.scrub_event


def test_database_error_details_are_dropped():
    from learning_api.error_reports import scrub_text

    raw = 'duplicate key value violates unique constraint "profiles_pkey"\nDETAIL:  Key (display_name)=(Putri Ayu) already exists.'
    cleaned = scrub_text(raw)
    assert "Putri" not in cleaned
    assert cleaned.startswith("duplicate key value violates unique constraint")
