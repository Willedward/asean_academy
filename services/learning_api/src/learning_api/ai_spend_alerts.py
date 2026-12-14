"""A warning when the academy's monthly AI spending nears a feature's academy cap.

At the cap the feature pauses for every student until the next month. The first time in a month
that a feature's academy total reaches ASEAN_ACADEMY_AI_SPEND_ALERT_PERCENT of its cap, a row goes
into ``ai_spend_alerts`` in the same transaction that reserved the cost. Only the request that
inserted the row sends the email, after its transaction has committed, from a background thread.
The email holds totals only, never student data; failures are logged by kind only.
"""

from __future__ import annotations

import logging
import threading
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from typing import Literal

from .email_sender import EmailError, OutgoingEmail, email_sender_for

LOGGER = logging.getLogger("learning_api.ai_spend_alerts")

Feature = Literal["tutor", "essay_feedback"]


@dataclass(frozen=True, slots=True)
class FeatureCap:
    label: str
    setting: str


FEATURES: dict[str, FeatureCap] = {
    "tutor": FeatureCap("AI tutor", "ASEAN_ACADEMY_TUTOR_ACADEMY_MONTHLY_COST_LIMIT_MICROS_SGD"),
    "essay_feedback": FeatureCap(
        "Essay feedback", "ASEAN_ACADEMY_ENGLISH_ESSAY_ACADEMY_MONTHLY_COST_LIMIT_MICROS_SGD"
    ),
}


@dataclass(frozen=True, slots=True)
class SpendAlert:
    feature: Feature
    usage_month: date
    percent: int
    spent_micros_sgd: int
    limit_micros_sgd: int


def reached(spent_micros_sgd: int, limit_micros_sgd: int, percent: int) -> bool:
    """Whether spending is at or above ``percent`` of the cap. Integer maths, no rounding."""
    return spent_micros_sgd * 100 >= limit_micros_sgd * percent


def sgd(micros: int) -> str:
    return f"S${micros / 1_000_000:,.2f}"


def build_email(alert: SpendAlert, to: str) -> OutgoingEmail:
    cap = FEATURES[alert.feature]
    used = alert.spent_micros_sgd * 100 // alert.limit_micros_sgd
    subject = f"NextScholar: {cap.label} spending at {alert.percent}% of the monthly cap"
    body = (
        f"{cap.label} spending for the whole academy has reached {alert.percent}% of its monthly cap.\n"
        "\n"
        f"Month: {alert.usage_month:%B %Y} (UTC)\n"
        f"Spent so far this month, including answers in progress: {sgd(alert.spent_micros_sgd)} ({used}%)\n"
        f"Monthly cap: {sgd(alert.limit_micros_sgd)}\n"
        "\n"
        f"When spending reaches the cap, {cap.label} pauses for all students until next month.\n"
        f"The cap is the setting {cap.setting} on Render.\n"
        "\n"
        "The admin AI usage page shows the same numbers. You get this email once a month per feature.\n"
    )
    return OutgoingEmail(to=to, subject=subject, body=body)


def _in_background(task: Callable[[], None]) -> None:
    threading.Thread(target=task, name="ai-spend-alert", daemon=True).start()


class AiSpendAlerts:
    def __init__(
        self,
        *,
        percent: int,
        recipients: tuple[str, ...] = (),
        sender=None,
        run: Callable[[Callable[[], None]], None] = _in_background,
    ):
        self.percent = percent
        self.recipients = recipients
        self.sender = sender
        self._run = run

    @classmethod
    def from_settings(cls, settings) -> AiSpendAlerts:
        return cls(
            percent=settings.ai_spend_alert_percent,
            recipients=settings.ai_spend_alert_emails,
            sender=email_sender_for(settings),
        )

    def record(
        self,
        connection,
        feature: Feature,
        usage_month: date,
        spent_micros_sgd: int,
        limit_micros_sgd: int,
    ) -> SpendAlert | None:
        """Inside the caller's transaction: the alert if this is the month's first crossing, else None."""
        if not reached(spent_micros_sgd, limit_micros_sgd, self.percent):
            return None
        inserted = connection.execute(
            """
            insert into ai_spend_alerts (
                feature, usage_month, threshold_percent, spent_micros_sgd, limit_micros_sgd
            ) values (%s, %s, %s, %s, %s)
            on conflict do nothing
            returning feature
            """,
            (feature, usage_month, self.percent, spent_micros_sgd, limit_micros_sgd),
        ).fetchone()
        if inserted is None:
            return None
        return SpendAlert(feature, usage_month, self.percent, spent_micros_sgd, limit_micros_sgd)

    def send_later(self, alert: SpendAlert | None) -> None:
        """Call after the transaction commits. Never raises."""
        if alert is None or self.sender is None or not self.recipients:
            return
        try:
            self._run(lambda: self._send(alert))
        except Exception as exc:  # noqa: BLE001 - a warning must never break a student's request
            LOGGER.warning("ai_spend_alert_error", extra={"error_type": type(exc).__name__})

    def _send(self, alert: SpendAlert) -> None:
        for address in self.recipients:
            try:
                self.sender.send(build_email(alert, address))
            except EmailError as exc:
                LOGGER.warning(
                    "ai_spend_alert_failed", extra={"feature": alert.feature, "error_code": str(exc)}
                )
            except Exception as exc:  # noqa: BLE001 - logged by kind only
                LOGGER.warning(
                    "ai_spend_alert_error",
                    extra={"feature": alert.feature, "error_type": type(exc).__name__},
                )
            else:
                LOGGER.info("ai_spend_alert_sent", extra={"feature": alert.feature})
