"""Cloudflare Turnstile: the server half of the bot check on the public forms.

Off unless ASEAN_ACADEMY_TURNSTILE_SECRET_KEY is set. When on, the waiting list, payment and upgrade
forms must carry a fresh token from the page, which is checked once with Cloudflare here. A token is
good for 300 seconds and only once.

Local work: Cloudflare's test secrets 1x0000000000000000000000000000000AA (always passes),
2x0000000000000000000000000000000AA (always fails), 3x0000000000000000000000000000000AA (already used).
"""

from __future__ import annotations

import json
import logging
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import Request as UrlRequest
from urllib.request import urlopen

from fastapi import HTTPException

LOGGER = logging.getLogger("learning_api.turnstile")
SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


def _default_transport(body: bytes, timeout_seconds: float) -> bytes:
    outbound = UrlRequest(SITEVERIFY_URL, data=body, method="POST",  # noqa: S310 - fixed https URL
                          headers={"Content-Type": "application/x-www-form-urlencoded"})
    with urlopen(outbound, timeout=timeout_seconds) as response:  # noqa: S310
        return response.read()


def _refuse() -> HTTPException:
    return HTTPException(403, detail={
        "code": "bot_check_failed",
        "message": "We couldn't check that you're not a robot. Reload the page and try again.",
    })


def require_human(settings, token: str | None, remote_ip: str | None, *, transport=None) -> None:
    """Raise 403 unless the token is good. Does nothing while the check is off."""
    secret = getattr(settings, "turnstile_secret_key", None)
    if not secret:
        return
    if not token:
        raise _refuse()
    fields = {"secret": secret, "response": token}
    if remote_ip:
        fields["remoteip"] = remote_ip
    try:
        result = json.loads((transport or _default_transport)(urlencode(fields).encode(), settings.turnstile_timeout_seconds))
    except (URLError, TimeoutError, OSError, ValueError) as exc:
        # Cloudflare itself could not be reached. The rate limits and the honeypot still apply.
        LOGGER.warning("turnstile_unreachable", extra={"reason": type(exc).__name__})
        if settings.turnstile_when_down == "allow":
            return
        raise HTTPException(503, detail={"code": "bot_check_unavailable",
                                          "message": "Sign-ups are paused for a moment. Try again in a few minutes."},
                            ) from None
    if result.get("success") is True:
        return
    codes = result.get("error-codes") or []
    if "internal-error" in codes and settings.turnstile_when_down == "allow":
        LOGGER.warning("turnstile_internal_error")
        return
    if any(code in codes for code in ("missing-input-secret", "invalid-input-secret")):
        # Our own key is wrong: say so loudly in the logs, never the key itself.
        LOGGER.error("turnstile_secret_rejected")
    LOGGER.info("turnstile_failed", extra={"codes": [str(code)[:40] for code in codes][:5]})
    raise _refuse()
