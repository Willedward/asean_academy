"""Error reports to Sentry for the learning API, off unless SENTRY_DSN is set.

NextScholar is used by children. A report must never carry a child's name, email,
answers, essays, tutor chat, a parent's WhatsApp number or a payment screenshot. So:
no request bodies, cookies, headers, query strings (except utm_*), users or local
variables are sent, and emails, phone numbers and tokens in messages are masked.

Free plan budget (Sentry Developer plan, about 5,000 errors a month): no tracing or
profiling; SENTRY_SAMPLE_RATE (0 to 1, default 1) lowers the share of errors sent.
"""

from __future__ import annotations

import logging
import os
import re
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

logger = logging.getLogger(__name__)

_KEEP_PARAM = re.compile(r"^utm_(source|medium|campaign|content|term)$")
_SAFE_CONTEXTS = {"os", "runtime", "trace", "device", "app", "cloud_resource"}
_EMAIL = re.compile(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", re.IGNORECASE)
_TOKEN = re.compile(r"\b[A-Za-z0-9_-]{32,}(?:\.[A-Za-z0-9_-]+){0,2}\b")
_PHONE = re.compile(r"\+?\d[\d\s().-]{6,}\d")
_MAX_TEXT = 300


_DB_DETAIL = re.compile(r"\n?\s*(DETAIL|HINT|CONTEXT):.*", re.DOTALL)


def scrub_text(value: str) -> str:
    # Database errors (psycopg) can carry row values after DETAIL:, such as a child's name: drop them.
    value = _DB_DETAIL.sub(" [details removed]", value)
    masked = _PHONE.sub("[number]", _TOKEN.sub("[token]", _EMAIL.sub("[email]", value)))
    return masked if len(masked) <= _MAX_TEXT else masked[:_MAX_TEXT] + "…"


def scrub_url(raw: str | None) -> str | None:
    if not raw:
        return raw
    try:
        parts = urlsplit(raw)
    except ValueError:
        return "[url removed]"
    kept = [(k, v[:60]) for k, v in parse_qsl(parts.query) if _KEEP_PARAM.match(k)]
    base = urlunsplit((parts.scheme, parts.netloc, scrub_text(parts.path), "", ""))
    return base + (f"?{urlencode(kept)}" if kept else "")


def scrub_breadcrumb(crumb: dict[str, Any], hint: Any = None) -> dict[str, Any] | None:
    category = str(crumb.get("category") or "")
    if category.startswith("ui.") or category == "console":
        return None
    data = crumb.get("data") or {}
    clean = {k: v for k, v in crumb.items() if k not in {"data", "message"}}
    if category in {"httplib", "http", "fetch", "xhr"}:
        clean["data"] = {
            "method": data.get("method"),
            "status_code": data.get("status_code"),
            "url": scrub_url(data.get("url")),
        }
        return clean
    if crumb.get("message"):
        clean["message"] = scrub_text(str(crumb["message"]))
    return clean


def scrub_event(event: dict[str, Any], hint: Any = None) -> dict[str, Any]:
    """The Sentry before_send hook."""
    clean = dict(event)
    for key in ("user", "extra", "server_name", "modules"):
        clean.pop(key, None)

    request = clean.get("request")
    if isinstance(request, dict):
        clean["request"] = {"url": scrub_url(request.get("url")), "method": request.get("method")}

    contexts = clean.get("contexts")
    if isinstance(contexts, dict):
        clean["contexts"] = {k: v for k, v in contexts.items() if k in _SAFE_CONTEXTS}

    if isinstance(clean.get("tags"), dict):
        clean["tags"] = {
            k: scrub_text(v) if isinstance(v, str) else v for k, v in clean["tags"].items()
        }

    if isinstance(clean.get("message"), str):
        clean["message"] = scrub_text(clean["message"])
    logentry = clean.get("logentry")
    if isinstance(logentry, dict):
        # Keep the formatted message only; the raw params can hold user data.
        message = logentry.get("formatted") or logentry.get("message") or ""
        clean["logentry"] = {"message": scrub_text(str(message))}
    if isinstance(clean.get("transaction"), str):
        clean["transaction"] = scrub_url(clean["transaction"])

    exception = clean.get("exception")
    if isinstance(exception, dict) and isinstance(exception.get("values"), list):
        values = []
        for value in exception["values"]:
            value = dict(value)
            if isinstance(value.get("value"), str):
                value["value"] = scrub_text(value["value"])
            stack = value.get("stacktrace")
            if isinstance(stack, dict) and isinstance(stack.get("frames"), list):
                value["stacktrace"] = {
                    **stack,
                    "frames": [
                        {k: v for k, v in f.items() if k != "vars"} for f in stack["frames"]
                    ],
                }
            values.append(value)
        clean["exception"] = {**exception, "values": values}

    breadcrumbs = clean.get("breadcrumbs")
    if isinstance(breadcrumbs, dict) and isinstance(breadcrumbs.get("values"), list):
        kept = [
            c for c in (scrub_breadcrumb(dict(c)) for c in breadcrumbs["values"]) if c is not None
        ]
        clean["breadcrumbs"] = {**breadcrumbs, "values": kept}
    return clean


def _sample_rate(raw: str | None) -> float:
    try:
        value = float(raw) if raw not in (None, "") else 1.0
    except ValueError:
        return 1.0
    return value if 0.0 <= value <= 1.0 else 1.0


def init_error_reports(environment: str, release: str | None) -> bool:
    """Starts Sentry when SENTRY_DSN is set. Returns True when it is on."""
    dsn = (os.getenv("SENTRY_DSN") or "").strip()
    if not dsn:
        return False
    try:
        import sentry_sdk
    except ImportError:  # pragma: no cover - the package is a normal dependency
        logger.warning("SENTRY_DSN is set but sentry-sdk is not installed; error reports are off")
        return False
    sentry_sdk.init(
        dsn=dsn,
        environment=os.getenv("SENTRY_ENVIRONMENT") or environment,
        release=release,
        send_default_pii=False,
        include_local_variables=False,
        max_request_body_size="never",
        sample_rate=_sample_rate(os.getenv("SENTRY_SAMPLE_RATE")),
        traces_sample_rate=None,
        max_breadcrumbs=30,
        before_send=scrub_event,
        before_breadcrumb=scrub_breadcrumb,
    )
    return True
