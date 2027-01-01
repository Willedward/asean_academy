"""Payment rules that need no database: image limits, month maths, email matching and invitation codes."""

from __future__ import annotations

import base64
import re
from datetime import UTC, date, datetime

import pytest
from image_fixtures import jpeg, jpeg_segment, png, png_chunk, webp, webp_chunk
from pydantic import ValidationError

from learning_api.manual_payments import (
    ChildEmailPair,
    ImageUpload,
    ParentDetails,
    PaymentError,
    PaymentSubmission,
    PlanCreate,
    SettingsUpdate,
    decode_image,
    mask_account,
    method_ready,
    onboarding_code,
    pick_amount_code,
)
from learning_api.paid_access import add_month, end_of_day


def upload(data: bytes, media_type: str = "image/png") -> ImageUpload:
    return ImageUpload(media_type=media_type, data_base64=base64.b64encode(data).decode())


@pytest.mark.parametrize(("data", "media_type"), [
    (jpeg(), "image/jpeg"),
    (png(), "image/png"),
    (webp(), "image/webp"),
])
def test_accepted_images(data, media_type):
    assert decode_image(upload(data, media_type)) == data


def test_uploads_lose_location_and_other_metadata():
    """Security audit L2 (Jan 2027): phone photos carry GPS and device details."""
    exif = b"Exif\x00\x00MM\x00*GPS-lat-lon-iPhone"
    icc = jpeg_segment(0xE2, b"ICC_PROFILE\x00\x01\x01profile")
    photo = jpeg(b"", jpeg_segment(0xE1, exif), icc, jpeg_segment(0xFE, b"comment"),
                 jpeg_segment(0xED, b"Photoshop 3.0 IPTC"))
    assert decode_image(upload(photo, "image/jpeg")) == jpeg(b"", icc)
    marked = png(b"", png_chunk(b"eXIf", exif), png_chunk(b"tEXt", b"Author\x00Ibu"),
                 png_chunk(b"iTXt", b"XML:com.adobe.xmp\x00\x00\x00\x00\x00<x/>"))
    assert decode_image(upload(marked)) == png()
    vp8x = webp_chunk(b"VP8X", bytes([0x0C, 0, 0, 0, 0, 0, 0, 0, 0, 0]))
    pixels = webp_chunk(b"VP8L", b"\x2f\x00\x00\x00\x00")
    tagged = webp(vp8x, pixels, webp_chunk(b"EXIF", exif), webp_chunk(b"XMP ", b"<x/>"))
    assert decode_image(upload(tagged, "image/webp")) == webp(
        webp_chunk(b"VP8X", bytes(10)), pixels)
    # A container that cannot be walked is refused, never stored as it came.
    for broken, media_type in ((b"\x89PNG\r\n\x1a\nnot-chunks", "image/png"),
                               (b"\xff\xd8\xff\xe1\xff\xff", "image/jpeg")):
        with pytest.raises(PaymentError) as refused:
            decode_image(upload(broken, media_type))
        assert refused.value.code == "image_invalid"


def test_image_limits():
    with pytest.raises(PaymentError) as large:
        decode_image(upload(png(b"0" * (2 * 1024 * 1024))))
    assert large.value.status == 413
    exact = png(b"0" * (2 * 1024 * 1024 - len(png(b"0"))+ 1))
    assert len(exact) == 2 * 1024 * 1024
    assert decode_image(upload(exact))  # Exactly 2 MB.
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
    responses = [request(app, "POST", "/api/v1/payments", json=body) for _ in range(11)]
    assert [r.status_code for r in responses[:10]] == [201] * 10 and responses[10].status_code == 429
    # The parent is told how long to wait, not just "later".
    assert re.fullmatch(r"Too many tries\. Try again in about \d+ (minutes?|hours)\.",
                        responses[10].json()["error"]["message"])


def test_bank_settings_are_tidied_and_checked():
    body = SettingsUpdate(bank_name="  Bank  Central Asia ", bank_account_number=" 123-456.789 0 ",
                          bank_account_holder="William  Sugiharto", bank_note="  ")
    assert body.bank_name == "Bank Central Asia" and body.bank_account_holder == "William Sugiharto"
    assert body.bank_account_number == "1234567890" and body.bank_note is None
    assert SettingsUpdate(bank_account_number="").bank_account_number is None  # Clears it.
    for bad in ("12ab5678", "1234", "1" * 31):
        with pytest.raises(ValidationError):
            SettingsUpdate(bank_account_number=bad)
    with pytest.raises(ValidationError):
        SettingsUpdate(payment_method="cash")


def test_account_numbers_are_masked_except_the_last_four():
    assert mask_account("1234567890") == "******7890"
    assert mask_account("12345") == "*2345"
    assert mask_account(None) is None


def test_payments_open_only_when_the_chosen_method_is_set_up():
    bank = {"bank_name": "BCA", "bank_account_number": "1234567890", "bank_account_holder": "William"}
    assert method_ready({"payment_method": "qris", "qris_set": True})
    assert not method_ready({"payment_method": "qris", "qris_set": False, **bank})
    assert method_ready({"payment_method": "bank_transfer", "qris_set": False, **bank})
    for field in bank:
        assert not method_ready({"payment_method": "bank_transfer", "qris_set": True, **bank, field: None})


def test_amount_codes_avoid_taken_codes_and_amounts():
    taken = set(range(1, 999)) - {500}
    assert pick_amount_code(299000, taken, set()) in (500, 999)
    assert pick_amount_code(299000, taken, {299999}) == 500  # Another payment asks for Rp 299.999.
    assert pick_amount_code(299000, taken | {500, 999}, set()) is None
    assert pick_amount_code(100_000_000 - 3, set(), set(), choose=max) == 3  # Never above the limit.
    assert pick_amount_code(299000, set(), set(), choose=min) == 1


def test_a_name_of_only_spaces_is_refused():
    from learning_api.parent_accounts import LinkRequest

    with pytest.raises(ValidationError):
        LinkRequest(code="NS-ABCD-EFGH", display_name="    ")
    assert LinkRequest(code="NS-ABCD-EFGH", display_name="  Ibu   Rahma ").display_name == "Ibu Rahma"
    with pytest.raises(ValidationError):
        PaymentSubmission.model_validate({
            "plan_id": "00000000-0000-0000-0000-000000000000", "child_email": "kid@example.com",
            "child_email_confirm": "kid@example.com", "parent_name": "    ", "parent_whatsapp": "+6281234567890",
            "parent_agreement": {"birth_month": "2012-05", "agreed_on": "2026-12-01"}, "agreed_privacy": True,
            "agreed_tutor": True, "screenshot": {"media_type": "image/png", "data_base64": "iVBORw0KGgo="}})


def parent_details(whatsapp: str) -> ParentDetails:
    return ParentDetails(
        plan_id="00000000-0000-0000-0000-000000000000", child_email="kid@example.com",
        child_email_confirm="kid@example.com", parent_name="Ibu", parent_whatsapp=whatsapp,
        parent_agreement={"birth_month": "2012-05", "agreed_on": "2026-12-01"},
    )


@pytest.mark.parametrize(("typed", "stored"), [
    ("+6281234567890", "+6281234567890"),
    ("+62 812-3456-7890", "+6281234567890"),
    ("081234567890", "+6281234567890"),
    ("0812 3456 7890", "+6281234567890"),
    ("(0812) 3456-7890", "+6281234567890"),
    ("+6591234567", "+6591234567"),
])
def test_whatsapp_numbers_typed_the_local_way_are_accepted(typed, stored):
    assert parent_details(typed).parent_whatsapp == stored


@pytest.mark.parametrize("typed", ["81234567890", "0212345678", "6281234567890", "08 12 34", "+0812345678"])
def test_whatsapp_numbers_that_are_not_phone_numbers_are_refused(typed):
    with pytest.raises(ValidationError, match="081234567890 or \\+6281234567890"):
        parent_details(typed)


def test_a_refused_field_is_listed_under_details_fields():
    """The pay form reads details.fields to say which answer to fix."""
    from test_admin import request

    from learning_api.config import Settings
    from learning_api.main import create_app

    app = create_app(Settings(environment="test", cors_origins=(), log_level="INFO",
                              abuse_hash_secret="synthetic-payment-secret-with-32-characters"))
    response = request(app, "POST", "/api/v1/payments", json={"parent_whatsapp": "12"})
    assert response.status_code == 422
    fields = response.json()["error"]["details"]["fields"]
    assert any(field["loc"][-1] == "parent_whatsapp" for field in fields)
