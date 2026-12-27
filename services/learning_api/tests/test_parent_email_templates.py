"""Parent email templates from packages/emails: filled safely, both languages, nothing left unfilled. No network."""

from __future__ import annotations

from datetime import UTC, datetime
from email import message_from_bytes

import pytest

from learning_api.email_sender import OutgoingEmail, SmtpEmailSender
from learning_api.parent_email_templates import (
    TemplateError,
    day_names,
    fields_of,
    last_day_names,
    render,
    rupiah,
)
from learning_api.payment_emails import receipt_email
from learning_api.renewal_reminders import reminder_email, whatsapp_message

WEB = "https://app.example.test"
ROW = {
    "parent_name": "Ibu <Rahma>", "child_email": "kid@example.test", "plan_label": "Monthly",
    "parent_email": "parent@example.test",
}


def test_dates_and_amounts_in_both_languages():
    # Access ends at midnight Jakarta time on 16 Feb, so the last day is 15 Feb.
    assert last_day_names(datetime(2027, 2, 15, 17, 0, tzinfo=UTC), "Asia/Jakarta") == (
        "15 Februari 2027", "15 February 2027")
    assert day_names(datetime(2026, 12, 28, 3, 0, tzinfo=UTC), "Asia/Jakarta") == (
        "28 Desember 2026", "28 December 2026")
    assert rupiah(299047) == "Rp 299.047"


def test_receipt_has_bahasa_then_english_and_escapes_html():
    subject, text, page = receipt_email(
        reference="NSP-ABC234", plan_label="Monthly <b>", amount_idr=299047,
        approved_at=datetime(2026, 12, 28, 3, 0, tzinfo=UTC),
        access_ends_at=datetime(2027, 1, 27, 17, 0, tzinfo=UTC), timezone="Asia/Jakarta",
        child_email="kid@example.test", signin_url=f"{WEB}/onboarding?code=a%2Fb",
    )
    assert subject == "Pembayaran disetujui / Payment approved: NSP-ABC234"
    assert text.index("Jumlah dibayar: Rp 299.047") < text.index("Amount paid: Rp 299.047")
    assert "Akses sampai: 27 Januari 2027" in text and "Access until: 27 January 2027" in text
    assert "Pembayaran tidak dapat dikembalikan." in text and "Payments can't be refunded." in text
    assert f"{WEB}/onboarding?code=a%2Fb" in text
    assert "Monthly &lt;b&gt;" in page and "Monthly <b>" not in page
    assert f'href="{WEB}/onboarding?code=a%2Fb"' in page
    assert "{{" not in text + page


def test_plan_ending_email_goes_to_the_parent_with_a_renew_link():
    email = reminder_email(ROW, "15 Februari 2027", "15 February 2027", f"{WEB}/pay")
    assert email.to == "parent@example.test"
    assert email.subject == "Akses NextScholar berakhir 15 Februari 2027 / NextScholar access ends 15 February 2027"
    assert email.body.index("berakhir pada akhir hari 15 Februari 2027") < email.body.index("ends at the end of")
    assert f"{WEB}/pay" in email.body and f'href="{WEB}/pay"' in email.html
    assert "Ibu &lt;Rahma&gt;" in email.html and "Pembayaran tidak dapat dikembalikan" in email.body
    assert "{{" not in email.body + email.html


def test_whatsapp_message_is_bilingual_and_works_without_a_web_address():
    message = whatsapp_message(ROW, "15 Februari 2027", "15 February 2027", None)
    assert message.startswith("Halo Ibu <Rahma>, ini NextScholar.") and "Hello Ibu <Rahma>" in message
    assert " /pay " in message


def test_missing_or_unknown_fields_are_refused():
    fields = fields_of("plan_ending_soon")
    values = dict.fromkeys(fields, "x")
    with pytest.raises(TemplateError, match="email_field_missing"):
        render("plan_ending_soon", {k: v for k, v in values.items() if k != "renew_url"})
    with pytest.raises(TemplateError, match="email_field_unknown"):
        render("plan_ending_soon", {**values, "password": "x"})


def test_html_goes_as_an_alternative_part_after_the_text():
    sender = SmtpEmailSender(host="smtp.example.test", port=587, sender="NextScholar <n@example.test>")
    message = sender.message(OutgoingEmail(to="p@example.test", subject="Hi", body="Plain", html="<p>Rich</p>"))
    parsed = message_from_bytes(message.as_bytes())
    assert parsed.get_content_type() == "multipart/alternative"
    assert [part.get_content_type() for part in parsed.get_payload()] == ["text/plain", "text/html"]
    plain = sender.message(OutgoingEmail(to="p@example.test", subject="Hi", body="Plain"))
    assert plain.get_content_type() == "text/plain"
