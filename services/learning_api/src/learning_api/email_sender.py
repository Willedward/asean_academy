"""Email over SMTP: plain text, with an optional HTML version. Off unless ASEAN_ACADEMY_EMAIL_ENABLED is true.

Works with any SMTP service that offers STARTTLS on port 587 (Gmail with an app password,
Google Workspace, Resend SMTP, Brevo SMTP) or implicit TLS on port 465. Uses only the standard
library. Never logs addresses, subjects or bodies.
"""

from __future__ import annotations

import smtplib
import ssl
from collections.abc import Callable
from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import formatdate, make_msgid, parseaddr

DEFAULT_TIMEOUT_SECONDS = 15.0


class EmailError(RuntimeError):
    """A send failed. The message is safe to log: it names the failure, never the content."""


@dataclass(frozen=True, slots=True)
class OutgoingEmail:
    to: str
    subject: str
    body: str
    # Optional HTML version (the React Email templates). Mail apps show it; others show ``body``.
    html: str | None = None


class SmtpEmailSender:
    def __init__(
        self,
        *,
        host: str,
        port: int,
        sender: str,
        username: str | None = None,
        password: str | None = None,
        reply_to: str | None = None,
        timeout: float = DEFAULT_TIMEOUT_SECONDS,
        smtp_factory: Callable[..., smtplib.SMTP] | None = None,
    ):
        if not host or not sender or "@" not in parseaddr(sender)[1]:
            raise ValueError("SMTP needs a host and a sender address")
        self.host, self.port = host, port
        self.sender, self.reply_to = sender, reply_to
        self._username, self._password = username, password
        self._timeout = timeout
        self._factory = smtp_factory

    def message(self, email: OutgoingEmail) -> EmailMessage:
        if "\n" in email.subject or "\r" in email.subject or "@" not in parseaddr(email.to)[1]:
            raise EmailError("email_invalid")
        message = EmailMessage()
        message["From"] = self.sender
        message["To"] = email.to
        message["Subject"] = email.subject
        message["Date"] = formatdate(localtime=False)
        message["Message-ID"] = make_msgid(domain=parseaddr(self.sender)[1].split("@")[-1])
        if self.reply_to:
            message["Reply-To"] = self.reply_to
        message.set_content(email.body)
        if email.html:
            message.add_alternative(email.html, subtype="html")
        return message

    def send(self, email: OutgoingEmail) -> None:
        message = self.message(email)
        context = ssl.create_default_context()
        try:
            if self._factory is not None:
                client = self._factory(self.host, self.port, timeout=self._timeout)
            elif self.port == 465:
                client = smtplib.SMTP_SSL(self.host, self.port, timeout=self._timeout, context=context)
            else:
                client = smtplib.SMTP(self.host, self.port, timeout=self._timeout)
            with client:
                if self.port != 465:
                    client.ehlo()
                    client.starttls(context=context)
                    client.ehlo()
                if self._username:
                    client.login(self._username, self._password or "")
                client.send_message(message)
        except smtplib.SMTPAuthenticationError as exc:
            raise EmailError("smtp_authentication_failed") from exc
        except smtplib.SMTPRecipientsRefused as exc:
            raise EmailError("smtp_recipient_refused") from exc
        except (smtplib.SMTPException, OSError) as exc:
            raise EmailError(f"smtp_{type(exc).__name__}") from exc


def email_sender_for(settings) -> SmtpEmailSender | None:
    """The configured sender, or ``None`` while email is switched off."""
    if not settings.email_enabled:
        return None
    return SmtpEmailSender(
        host=settings.smtp_host or "",
        port=settings.smtp_port,
        sender=settings.email_from or "",
        username=settings.smtp_username,
        password=settings.smtp_password,
        reply_to=settings.email_reply_to,
    )
