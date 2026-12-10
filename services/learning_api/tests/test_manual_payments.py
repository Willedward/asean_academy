"""Payment rules that need no database: image limits, month maths, email matching and invitation codes."""

from __future__ import annotations

import base64
from datetime import UTC, date, datetime

import pytest
from pydantic import ValidationError

from learning_api.manual_payments import (
    ChildEmailPair,
    ImageUpload,
    PaymentError,
    PlanCreate,
    decode_image,
    onboarding_code,
)
from learning_api.paid_access import add_month, end_of_day


def upload(data: bytes, media_type: str = "image/png") -> ImageUpload:
    return ImageUpload(media_type=media_type, data_base64=base64.b64encode(data).decode())


@pytest.mark.parametrize(("data", "media_type"), [
    (b"\xff\xd8\xff\xe0jpeg", "image/jpeg"),
    (b"\x89PNG\r\n\x1a\npng", "image/png"),
    (b"RIFF\x00\x00\x00\x00WEBPVP8 ", "image/webp"),
])
def test_accepted_images(data, media_type):
    assert decode_image(upload(data, media_type)) == data


def test_image_limits():
    with pytest.raises(PaymentError) as large:
        decode_image(upload(b"\x89PNG\r\n\x1a\n" + b"0" * (2 * 1024 * 1024)))
    assert large.value.status == 413
    assert decode_image(upload(b"\x89PNG\r\n\x1a\n" + b"0" * (2 * 1024 * 1024 - 8)))  # Exactly 2 MB.
    with pytest.raises(PaymentError) as mismatch:
        decode_image(upload(b"\xff\xd8\xffjpeg", "image/png"))
    assert mismatch.value.code == "image_type_invalid"
    with pytest.raises(ValidationError):
        upload(b"GIF89a", "image/gif")


@pytest.mark.parametrize(("start", "end"), [
    (datetime(2027, 1, 15, 9, tzinfo=UTC), datetime(2027, 2, 15, 9, tzinfo=UTC)),
    (datetime(2027, 1, 31, 9, tzinfo=UTC), datetime(2027, 2, 28, 9, tzinfo=UTC)),
    (datetime(2028, 1, 31, 9, tzinfo=UTC), datetime(2028, 2, 29, 9, tzinfo=UTC)),
    (datetime(2027, 12, 20, 9, tzinfo=UTC), datetime(2028, 1, 20, 9, tzinfo=UTC)),
])
def test_one_month(start, end):
    assert add_month(start) == end


def test_access_runs_through_the_test_date_in_jakarta():
    assert end_of_day(date(2027, 3, 14), "Asia/Jakarta") == datetime(2027, 3, 14, 17, tzinfo=UTC)


def test_child_email_is_normalised_and_must_match():
    pair = ChildEmailPair(child_email=" Kid@Example.COM ", child_email_confirm="kid@example.com")
    assert pair.child_email == "kid@example.com"
    with pytest.raises(ValidationError):
        ChildEmailPair(child_email="kid@example.com", child_email_confirm="kld@example.com")
    with pytest.raises(ValidationError):
        ChildEmailPair(child_email="not-an-email", child_email_confirm="not-an-email")


def test_until_test_plan_needs_a_date():
    with pytest.raises(ValidationError):
        PlanCreate(kind="until_test", label="Test", price_idr=1000)
    with pytest.raises(ValidationError):
        PlanCreate(kind="monthly", label="Monthly", price_idr=1000, test_date=date(2027, 1, 1))


def test_onboarding_codes_are_stable_and_change_with_the_generation():
    code = onboarding_code("secret" * 6, "payment", 1)
    assert code == onboarding_code("secret" * 6, "payment", 1) and len(code) >= 40
    assert code != onboarding_code("secret" * 6, "payment", 2)
    assert code != onboarding_code("other" * 7, "payment", 1)


def test_public_submission_is_rate_limited_per_address():
    from test_admin import request

    from learning_api.config import Settings
    from learning_api.main import create_app

    app = create_app(Settings(environment="test", cors_origins=(), log_level="INFO", rate_limits_enabled=True,
                              abuse_hash_secret="synthetic-payment-secret-with-32-characters"))
    body = {"plan_id": "00000000-0000-0000-0000-000000000000", "child_email": "kid@example.com",
            "child_email_confirm": "kid@example.com", "parent_name": "Ibu", "parent_whatsapp": "+6281234567890",
            "parent_agreement": {"birth_month": "2012-05", "agreed_on": "2026-12-01"}, "agreed_privacy": True,
            "agreed_tutor": True, "screenshot": {"media_type": "image/png", "data_base64": "iVBORw0KGgo="},
            "website": "bot"}
    codes = [request(app, "POST", "/api/v1/payments", json=body).status_code for _ in range(11)]
    assert codes[:10] == [201] * 10 and codes[10] == 429
