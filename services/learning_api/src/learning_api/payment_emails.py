"""Short plain-text emails to parents after a payment decision, and WhatsApp message text.

Emails go only when ASEAN_ACADEMY_EMAIL_ENABLED is on and the parent gave an email on the form.
The decision commits first; the email is sent afterwards and its outcome is recorded on the
payment for the admin. A failed send never changes the decision. Logs carry the payment
reference's outcome only, never addresses or text.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta
from typing import Literal
from urllib.parse import quote
from zoneinfo import ZoneInfo

from .email_sender import EmailError, OutgoingEmail
from .parent_email_templates import day_names, last_day_names, rupiah
from .parent_email_templates import render as render_template

LOGGER = logging.getLogger("learning_api.payment_emails")

EmailKind = Literal["approved", "rejected"]
SUPPORT_EMAIL = "nextscholar1@gmail.com"


def status_link(web_url: str | None, token: str) -> str | None:
    return f"{web_url}/pay/status#t={quote(token, safe='')}" if web_url else None


def signup_link(web_url: str | None, code: str | None) -> str | None:
    return f"{web_url}/onboarding?code={quote(code, safe='')}" if web_url and code else None


def last_access_day(ends_at: datetime, timezone: str) -> str:
    """The last day with access, in the learner's timezone. Access ends at the start of ``ends_at``."""
    local = (ends_at - timedelta(microseconds=1)).astimezone(ZoneInfo(timezone))
    return f"{local.day} {local:%B %Y}"


def approved_email(
    *,
    reference: str,
    plan_label: str,
    access_ends_at: datetime | None,
    timezone: str,
    child_email: str,
    signup_url: str | None,
    web_url: str | None,
) -> tuple[str, str]:
    lines = [
        "Hello,",
        "",
        f"Your NextScholar payment {reference} has been approved. Thank you!",
        "",
        f"Plan: {plan_label}",
    ]
    if access_ends_at is not None:
        lines.append(f"Access until: {last_access_day(access_ends_at, timezone)}")
    lines += ["", "How your child signs in:"]
    if signup_url:
        lines += [
            f"1. Open this sign-up link: {signup_url}",
            f"2. Choose \"Continue with Google\" and sign in with {child_email}.",
            "3. Follow the short setup, then start learning.",
        ]
    else:
        where = f" at {web_url}" if web_url else ""
        lines += [
            f"1. Open NextScholar{where}.",
            f"2. Choose \"Continue with Google\" and sign in with {child_email}.",
        ]
    lines += [
        "",
        "Your child must use that Google account. Another account will not have access.",
        "",
        f"Questions? Reply to this email or write to {SUPPORT_EMAIL}.",
        "",
        "NextScholar",
    ]
    return f"Payment approved: {reference}", "\n".join(lines) + "\n"


def rejected_email(*, reference: str, reason: str, status_url: str | None) -> tuple[str, str]:
    lines = [
        "Hello,",
        "",
        f"We could not approve your NextScholar payment {reference}.",
        "",
        f"Reason: {reason}",
        "",
    ]
    if status_url:
        lines += [f"You can send a new screenshot from your private status page: {status_url}"]
    else:
        lines += ["You can send a new screenshot from the private status link you saved when you paid."]
    lines += [
        "Please do this within 30 days. Do not share this link: it shows your payment details.",
        "",
        f"Questions? Reply to this email or write to {SUPPORT_EMAIL}.",
        "",
        "NextScholar",
    ]
    return f"Payment not approved yet: {reference}", "\n".join(lines) + "\n"


def send_payment_email(repository, sender, payment_id, kind: EmailKind, web_url: str | None) -> str | None:
    """Send the email for a committed decision and record the outcome. Never raises."""
    try:
        email = repository.email_for(payment_id, kind, web_url)
        if email is None:
            return None
        try:
            sender.send(email)
            outcome, error = "sent", None
        except EmailError as exc:
            outcome, error = "failed", str(exc)
        repository.record_email(payment_id, kind, outcome)
    except Exception as exc:  # noqa: BLE001 - email must never break a decision
        LOGGER.warning("payment_email_error", extra={"error_type": type(exc).__name__, "kind": kind})
        return None
    if outcome == "sent":
        LOGGER.info("payment_email_sent", extra={"kind": kind})
    else:
        LOGGER.warning("payment_email_failed", extra={"kind": kind, "error_code": error})
    return outcome


def receipt_email(
    *,
    reference: str,
    plan_label: str,
    amount_idr: int,
    approved_at: datetime,
    access_ends_at: datetime | None,
    timezone: str,
    child_email: str,
    signin_url: str,
) -> tuple[str, str, str]:
    """(subject, text, html) for the approval email, which is the parent's receipt. Bahasa first, then English."""
    paid_id, paid_en = day_names(approved_at, timezone)
    until_id, until_en = last_day_names(access_ends_at, timezone) if access_ends_at else ("-", "-")
    text, page = render_template("payment_receipt", {
        "reference": reference, "plan_label": plan_label, "amount": rupiah(amount_idr),
        "paid_on_id": paid_id, "paid_on_en": paid_en, "access_until_id": until_id, "access_until_en": until_en,
        "child_email": child_email, "signin_url": signin_url,
        "support_email": SUPPORT_EMAIL,
    })
    return f"Pembayaran disetujui / Payment approved: {reference}", text, page


def build_email(to: str, content: tuple[str, str] | tuple[str, str, str]) -> OutgoingEmail:
    subject, body, *rest = content
    return OutgoingEmail(to=to, subject=subject, body=body, html=rest[0] if rest else None)
