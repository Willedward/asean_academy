"""Manual QRIS and bank-transfer payments for the beta.

A parent opens the public payment page (no sign-in), picks a plan, pays the static QRIS code or transfers to the
bank account shown there (staff choose which in Admin), and submits the child's email, their own name and WhatsApp number, the parent agreement and a screenshot.
They get a private status link. A founder matches the screenshot against the bank app and approves it.

Every amount the page shows carries a unique 3-digit code (Rp 299.000 becomes Rp 299.047), held for the parent
from the moment the amount is shown, so one bank statement line matches one family.

Approval adds access for the child's email. If the child has no account yet, it creates the usual student
invitation through the same code path admins use, so sign-up and onboarding are unchanged.
"""

from __future__ import annotations

import base64
import binascii
import csv
import hashlib
import hmac
import io
import ipaddress
import logging
import re
import secrets
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID, uuid4

import psycopg
import psycopg.sql
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from fastapi.responses import Response
from fastapi.security import HTTPAuthorizationCredentials
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import Field, field_validator, model_validator

from .abuse import POLICIES, RateLimitPolicy, client_ip, opaque_subject
from .admin_contracts import (
    PRIVACY_NOTICE_VERSION,
    CreateInvitationRequest,
    ParentAgreement,
    normalize_invitation_email,
)
from .admin_repository import BetaOperationsError, PostgresBetaOperationsRepository
from .contracts import ApiModel
from .conventions import current_request_id
from .db import connect
from .dependencies import (
    AcademicAdminLearnerDependency,
    AdminWriteRateLimitDependency,
    bearer,
    current_learner,
    rate_limiter,
)
from .email_sender import OutgoingEmail, email_sender_for
from .identity import AuthenticatedLearner
from .image_metadata import ImageMetadataError, strip_image_metadata
from .paid_access import TIER_RANK, PlanTier, add_month, end_of_day
from .payment_emails import (
    EmailKind,
    approved_email,
    build_email,
    receipt_email,
    rejected_email,
    send_payment_email,
    signup_link,
)
from .payment_emails import status_link as parent_status_link
from .plan_upgrades import CurrentPlan, TargetPlan, UpgradeNotAllowed, quote_upgrade
from .turnstile import require_human

LOGGER = logging.getLogger("learning_api.manual_payments")

MAX_IMAGE_BYTES = 2 * 1024 * 1024
# Base64 makes a 2 MB image about 2.8 MB of JSON. The body-size middleware allows this on upload paths only.
UPLOAD_BODY_LIMIT_BYTES = 3_000_000
UPLOAD_PATHS = frozenset({
    "/api/v1/payments", "/api/v1/payments/status/screenshot", "/api/v1/admin/payment-settings/qris-image",
    "/api/v1/payments/upgrade",
})
IMAGE_TYPES = ("image/jpeg", "image/png", "image/webp")
SCREENSHOT_RETENTION = timedelta(days=90)
# A rejected request the parent never re-uploads stops counting as pending after this.
STATUS_LINK_LIFETIME = timedelta(days=30)
REJECTED_LIFETIME = timedelta(days=30)
INVITATION_DAYS = 90
# Payments enrol the child in the same course as a Sec 3-entry invitation.
PAYMENT_TRACK = "sec3-entry"  # maths enrolment; English is open to signed-in learners and GAT needs any active enrolment, so paid families get all three
MAX_PENDING_PER_EMAIL = 3
REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
OPEN_STATUSES = ("awaiting_approval",)
# The highest amount a payment may ask for (the payment_requests check).
MAX_AMOUNT_IDR = 100_000_000
# How long a parent keeps the unique amount the page showed them. A late submission still uses its code.
HOLD_LIFETIME = timedelta(days=3)
HOLD_RETENTION = timedelta(days=30)
# Live holds one account (or one network, for a parent who is not signed in) may keep at once.
MAX_HOLDS_PER_HOLDER = 3
BANK_FIELDS = ("bank_name", "bank_account_number", "bank_account_holder")

POLICIES["payment_submit_ip"] = RateLimitPolicy("payment_submit_ip", 10, 60 * 60, "ip")
POLICIES["payment_submit_email"] = RateLimitPolicy("payment_submit_email", 5, 24 * 60 * 60, "payment-email")
POLICIES["payment_status_ip"] = RateLimitPolicy("payment_status_ip", 120, 60 * 60, "ip")
# Each new amount holds one of 999 codes for three days, so new holds are limited per address.
POLICIES["payment_amount_ip"] = RateLimitPolicy("payment_amount_ip", 30, 60 * 60, "ip")

PaymentStatus = Literal["awaiting_approval", "approved", "rejected", "refunded", "expired"]
PlanKind = Literal["monthly", "until_test"]
ImageType = Literal["image/jpeg", "image/png", "image/webp"]
PaymentMethod = Literal["qris", "bank_transfer", "overseas_transfer"]
# The way to pay that staff switch on in Admin.
ActiveMethod = Literal["qris", "bank_transfer"]


class PaymentError(Exception):
    def __init__(self, code: str, message: str, status: int):
        super().__init__(message)
        self.code, self.status = code, status


# ---------------------------------------------------------------------------------------------- contracts


def _whatsapp(value: str) -> str:
    number = re.sub(r"[\s\-()]", "", value)
    # Most Indonesian parents type their number the local way, 0812...: that is +62812...
    if re.fullmatch(r"08[0-9]+", number):
        number = "+62" + number[1:]
    if not re.fullmatch(r"\+[1-9][0-9]{7,14}", number):
        raise ValueError("Use a number like 081234567890 or +6281234567890.")
    return number


class ImageUpload(ApiModel):
    media_type: ImageType
    data_base64: str = Field(min_length=4, max_length=UPLOAD_BODY_LIMIT_BYTES)


class ChildEmailPair(ApiModel):
    child_email: str = Field(min_length=5, max_length=320)
    child_email_confirm: str = Field(min_length=5, max_length=320)

    @field_validator("child_email", "child_email_confirm")
    @classmethod
    def normalize(cls, value: str) -> str:
        return normalize_invitation_email(value)

    @model_validator(mode="after")
    def emails_match(self):
        if self.child_email != self.child_email_confirm:
            raise ValueError("The two email addresses do not match.")
        return self


class ParentDetails(ChildEmailPair):
    plan_id: UUID
    parent_name: str = Field(min_length=1, max_length=80)
    parent_whatsapp: str = Field(min_length=8, max_length=24)
    # Optional. Used only to email the parent when the payment is approved or rejected.
    parent_email: str | None = Field(default=None, max_length=320)
    parent_agreement: ParentAgreement

    @field_validator("parent_email")
    @classmethod
    def tidy_parent_email(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        return normalize_invitation_email(value)

    @field_validator("parent_name")
    @classmethod
    def tidy_name(cls, value: str) -> str:
        name = " ".join(value.split())
        if not name:  # Only spaces: refuse it here, before the database check fails with a 500.
            raise ValueError("Type your name.")
        return name

    @field_validator("parent_whatsapp")
    @classmethod
    def e164(cls, value: str) -> str:
        return _whatsapp(value)


class PaymentSubmission(ParentDetails):
    # The boxes of the parent agreement: the privacy notice, and the AI tutor (only for plans that include it).
    agreed_privacy: Literal[True]
    agreed_tutor: bool = False
    # Any receipt image is accepted for either method.
    payment_method: PaymentMethod = "qris"
    # The hold for the unique amount the page showed. Pages from before unique amounts send none.
    amount_hold_token: str | None = Field(default=None, min_length=20, max_length=200)
    screenshot: ImageUpload
    website: str = Field(default="", max_length=200)  # Honeypot: people leave it empty.
    turnstile_token: str | None = Field(default=None, max_length=2048)  # The bot check, when it is on.


class SubmissionResult(ApiModel):
    status_token: str
    reference: str


class StatusLookup(ApiModel):
    token: str = Field(min_length=20, max_length=200)


class Reupload(StatusLookup):
    screenshot: ImageUpload


class PublicPlan(ApiModel):
    plan_id: UUID
    kind: PlanKind
    tier: PlanTier
    label: str
    price_idr: int
    test_date: date | None


class BankDetails(ApiModel):
    """What a parent needs to transfer to the bank account staff set in Admin. Plain text, never HTML."""

    bank_name: str
    account_number: str
    account_holder: str
    note: str | None


class PaymentOptions(ApiModel):
    payments_open: bool
    # How parents pay: the QRIS image, or the bank account in `bank`.
    payment_method: ActiveMethod
    bank: BankDetails | None
    # Changes when an admin uploads a new QRIS image, so pages can refresh it.
    qris_version: str | None
    plans: list[PublicPlan]
    notice_version: str
    # Plain text for parents outside Indonesia, only while staff have it switched on. Never HTML.
    overseas_details: str | None


class AmountRequest(ApiModel):
    plan_id: UUID
    # For an upgrade: the token from the parent's private status link.
    upgrade_token: str | None = Field(default=None, min_length=20, max_length=200)
    # The hold the page got before, kept so a reload shows the same amount.
    hold_token: str | None = Field(default=None, min_length=20, max_length=200)


class AmountHold(ApiModel):
    hold_token: str
    # 1 to 999, added to the price.
    amount_code: int
    base_amount_idr: int
    # What to transfer, code included.
    amount_idr: int
    expires_at: datetime


class PaymentStatusView(ApiModel):
    reference: str
    status: PaymentStatus
    plan_kind: PlanKind
    plan_tier: PlanTier
    plan_label: str
    test_date: date | None
    amount_idr: int
    # The reference of the payment this one upgrades, if it is an upgrade.
    upgrade_of_reference: str | None
    child_email: str
    parent_name: str
    created_at: datetime
    submitted_at: datetime | None
    decided_at: datetime | None
    rejection_reason: str | None
    access_starts_at: datetime | None
    access_ends_at: datetime | None
    # The child's sign-up code, while the invitation is waiting to be used. Open /onboarding?code=...
    onboarding_code: str | None


EmailStatus = Literal["pending", "sent", "failed"]


class AdminPayment(ApiModel):
    payment_id: UUID
    reference: str
    status: PaymentStatus
    child_email: str
    parent_name: str
    parent_whatsapp: str
    parent_email: str | None
    # The latest email to the parent about this payment: pending (sending), sent or failed.
    email_status: EmailStatus | None
    email_kind: Literal["approved", "rejected"] | None
    email_updated_at: datetime | None
    plan_kind: PlanKind
    plan_tier: PlanTier
    plan_label: str
    test_date: date | None
    amount_idr: int
    # The unique code in amount_idr (its last three digits), for matching the bank statement. Null before codes.
    amount_code: int | None
    # Another payment awaiting approval asks for the same amount.
    duplicate_amount: bool
    upgrade_of_reference: str | None
    payment_method: PaymentMethod
    birth_month: str | None
    parent_agreed_on: date
    has_account: bool
    student_name: str | None
    invitation_status: Literal["waiting", "used", "revoked", "expired"] | None
    onboarding_code: str | None
    created_at: datetime
    submitted_at: datetime | None
    decided_at: datetime | None
    decided_by_email: str | None
    # The latest approval, from the payment's admin history. A refund becomes the decision but keeps this.
    approved_at: datetime | None
    approved_by_email: str | None
    rejection_reason: str | None
    admin_note: str | None
    screenshot_count: int
    duplicate_screenshot: bool
    other_pending_for_email: bool
    access_starts_at: datetime | None
    access_ends_at: datetime | None
    access_revoked_at: datetime | None


class AdminPaymentList(ApiModel):
    payments: list[AdminPayment]


class RejectBody(ApiModel):
    reason: str = Field(min_length=1, max_length=500)


class NoteBody(ApiModel):
    note: str = Field(min_length=1, max_length=500)


class OptionalNote(ApiModel):
    note: str | None = Field(default=None, max_length=500)


class ManualPayment(ParentDetails):
    note: str = Field(min_length=1, max_length=500)


class ManualPaymentResult(ApiModel):
    payment: AdminPayment
    status_token: str


class PlanCreate(ApiModel):
    kind: PlanKind
    # Practice (no AI) or Practice + AI Tutor. Fixed once the plan exists: make a new plan to change it.
    tier: PlanTier
    label: str = Field(min_length=1, max_length=80)
    price_idr: int = Field(ge=1000, le=100_000_000)
    test_date: date | None = None

    @model_validator(mode="after")
    def test_date_for_until_test(self):
        if (self.kind == "until_test") != (self.test_date is not None):
            raise ValueError("An until-the-test plan needs a test date; a monthly plan must not have one.")
        return self


class PlanUpdate(ApiModel):
    label: str | None = Field(default=None, min_length=1, max_length=80)
    price_idr: int | None = Field(default=None, ge=1000, le=100_000_000)
    test_date: date | None = None
    active: bool | None = None


class AdminPlan(PublicPlan):
    active: bool
    created_at: datetime
    updated_at: datetime


class UpgradeOffer(ApiModel):
    plan_id: UUID
    label: str
    kind: PlanKind
    tier: PlanTier
    price_idr: int
    # What to pay now: only the difference.
    amount_idr: int
    months_left: int | None
    access_ends_at: datetime


class UpgradeOptions(ApiModel):
    current_tier: PlanTier | None
    current_kind: PlanKind | None
    access_ends_at: datetime | None
    offers: list[UpgradeOffer]
    # An upgrade already waiting for approval.
    pending_reference: str | None
    # Why there is nothing to offer, when there isn't.
    reason: str | None


class UpgradeSubmission(StatusLookup):
    plan_id: UUID
    agreed_tutor: bool = False
    payment_method: PaymentMethod = "qris"
    amount_hold_token: str | None = Field(default=None, min_length=20, max_length=200)
    screenshot: ImageUpload
    website: str = Field(default="", max_length=200)  # Honeypot.
    turnstile_token: str | None = Field(default=None, max_length=2048)  # The bot check, when it is on.


class PaymentSettingsView(ApiModel):
    plans: list[AdminPlan]
    beta_ends_on: date | None
    qris_set: bool
    qris_updated_at: datetime | None
    overseas_enabled: bool
    overseas_details: str | None
    payment_method: ActiveMethod
    bank_name: str | None
    bank_account_number: str | None
    bank_account_holder: str | None
    bank_note: str | None
    # The chosen way to pay is set up and at least one plan is on sale.
    payments_open: bool


class SettingsUpdate(ApiModel):
    """Only the fields sent are changed."""

    beta_ends_on: date | None = None
    overseas_enabled: bool | None = None
    overseas_details: str | None = Field(default=None, max_length=2000)
    payment_method: ActiveMethod | None = None
    # Send an empty value to clear one. The bank fields cannot be empty while bank transfer is on.
    bank_name: str | None = Field(default=None, max_length=80)
    bank_account_number: str | None = Field(default=None, max_length=40)
    bank_account_holder: str | None = Field(default=None, max_length=120)
    bank_note: str | None = Field(default=None, max_length=300)

    @field_validator("bank_name", "bank_account_holder", "bank_note")
    @classmethod
    def tidy_line(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return " ".join(value.split()) or None

    @field_validator("bank_account_number")
    @classmethod
    def account_digits(cls, value: str | None) -> str | None:
        if value is None:
            return None
        digits = re.sub(r"[\s.\-]", "", value)
        if not digits:
            return None
        if not re.fullmatch(r"[0-9]{5,30}", digits):
            raise ValueError("Use only the digits of the account number (5 to 30).")
        return digits

    @field_validator("overseas_details")
    @classmethod
    def tidy_details(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.replace("\r\n", "\n").strip()
        return value or None


# ---------------------------------------------------------------------------------------------- helpers


def decode_image(upload: ImageUpload) -> bytes:
    """Bytes of a JPEG, PNG or WebP image of at most 2 MB whose content matches its declared type."""
    try:
        data = base64.b64decode(upload.data_base64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise PaymentError("image_invalid", "The image could not be read. Try another file.", 422) from exc
    if not data:
        raise PaymentError("image_invalid", "The image is empty.", 422)
    if len(data) > MAX_IMAGE_BYTES:
        raise PaymentError("image_too_large", "The image must be 2 MB or smaller.", 413)
    signatures = {
        "image/jpeg": data[:3] == b"\xff\xd8\xff",
        "image/png": data[:8] == b"\x89PNG\r\n\x1a\n",
        "image/webp": data[:4] == b"RIFF" and data[8:12] == b"WEBP",
    }
    if not signatures[upload.media_type]:
        raise PaymentError("image_type_invalid", "Upload a JPEG, PNG or WebP image.", 415)
    # Phone photos can carry the parent's GPS position and device (security audit L2, Jan 2027).
    try:
        return strip_image_metadata(data, upload.media_type)
    except ImageMetadataError as exc:
        raise PaymentError("image_invalid", "The image could not be read. Try another file.", 422) from exc


def mask_account(number: str | None) -> str | None:
    """An account number for logs and the audit trail: only the last four digits show."""
    if not number:
        return number
    return "*" * max(len(number) - 4, 0) + number[-4:]


def method_ready(settings: dict) -> bool:
    """The way to pay that staff switched on is set up: a QRIS image, or all three bank details."""
    if settings["payment_method"] == "bank_transfer":
        return all(settings.get(field) for field in BANK_FIELDS)
    return bool(settings["qris_set"])


def pick_amount_code(base_amount: int, taken_codes: set[int], taken_amounts: set[int], choose=secrets.choice) -> int | None:
    """A code from 1 to 999 that no open payment or hold for this plan uses, and that makes an amount no other
    open payment asks for. None when every code is taken."""
    free = [code for code in range(1, 1000)
            if code not in taken_codes and base_amount + code not in taken_amounts
            and base_amount + code <= MAX_AMOUNT_IDR]
    return choose(free) if free else None


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def status_token(secret: str, payment_id: UUID | str) -> str:
    """The status token for a form payment that gave a parent email, derived like the onboarding code.

    Deriving it lets a rejection email carry the parent's status link without storing the token.
    Only its digest is stored, as for every status token.
    """
    mac = hmac.new(secret.encode(), f"payment-status:{payment_id}".encode(), hashlib.sha256)
    return base64.urlsafe_b64encode(mac.digest()).decode().rstrip("=")


def _reference() -> str:
    return "NSP-" + "".join(secrets.choice(REFERENCE_ALPHABET) for _ in range(6))


def onboarding_code(secret: str, payment_id: UUID | str, generation: int) -> str:
    """The invitation code for a payment, derived from a server secret so it is never stored.

    Only its digest is in beta_invitations, as for every invitation. A corrected email bumps the generation.
    """
    mac = hmac.new(secret.encode(), f"payment-invitation:{payment_id}:{generation}".encode(), hashlib.sha256)
    return base64.urlsafe_b64encode(mac.digest()).decode().rstrip("=")


def _csv_cell(value) -> str:
    text = "" if value is None else str(value)
    # Spreadsheet apps run cells that start with these as formulas.
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


# Only what the payment page needs; never the QRIS image itself.
SETTINGS_SELECT = """
    select qris_sha256, qris_image is not null as qris_set, overseas_enabled, overseas_details,
           overseas_enabled and overseas_details is not null as overseas, payment_method,
           bank_name, bank_account_number, bank_account_holder, bank_note
    from payment_settings where id
"""

ADMIN_SELECT = """
    select r.*, p.display_name as student_name, p.id as account_id,
           (select u.reference from payment_requests u where u.id = r.upgrade_of) as upgrade_of_reference,
           d.email as decided_by_email, approval.approved_at, approval.approved_by_email,
           g.starts_at as access_starts_at, g.ends_at as access_ends_at, g.revoked_at as access_revoked_at,
           i.use_count as invitation_uses, i.revoked_at as invitation_revoked_at,
           i.expires_at as invitation_expires_at,
           (select count(*) from payment_screenshots s where s.payment_request_id = r.id) as screenshot_count,
           exists (select 1 from payment_screenshots a join payment_screenshots b
                     on b.sha256 = a.sha256 and b.payment_request_id <> a.payment_request_id
                   where a.payment_request_id = r.id) as duplicate_screenshot,
           exists (select 1 from payment_requests o where o.child_email = r.child_email and o.id <> r.id
                     and o.status = 'awaiting_approval') as other_pending_for_email,
           r.amount_code is not null and exists (
               select 1 from payment_requests o where o.amount_idr = r.amount_idr and o.id <> r.id
                 and o.status = 'awaiting_approval') as duplicate_amount
    from payment_requests r
    left join lateral (select id, display_name from profiles
                       where lower(btrim(email)) = r.child_email and role = 'student' limit 1) p on true
    left join profiles d on d.id = r.decided_by
    left join lateral (select e.created_at as approved_at, a.email as approved_by_email
                       from payment_admin_events e left join profiles a on a.id = e.actor_id
                       where e.payment_request_id = r.id and e.action in ('approve', 'mark_paid', 'manual_payment')
                       order by e.id desc limit 1) approval on true
    left join payment_access_grants g on g.payment_request_id = r.id
    left join beta_invitations i on i.id = r.invitation_id
"""


class ManualPaymentRepository:
    def __init__(self, database_url: str, secret: str, timezone: str, *, receipt_template: bool = False):
        self.database_url = database_url
        self.secret = secret
        self.timezone = timezone
        self.receipt_template = receipt_template

    def _connect(self):
        return connect(self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row)

    # ------------------------------------------------------------------------------------ housekeeping

    @staticmethod
    def housekeeping(connection, now: datetime | None = None) -> dict[str, int]:
        """Expire stale rejections and delete screenshots 90 days after a decision. Runs on every queue view
        and parent submission, and from scripts/purge_payment_screenshots.py."""
        now = now or datetime.now(UTC)
        expired = connection.execute(
            """update payment_requests set status = 'expired', decided_at = %s, updated_at = %s
               where status = 'rejected' and decided_at < %s""",
            (now, now, now - REJECTED_LIFETIME),
        ).rowcount
        purged = connection.execute(
            """delete from payment_screenshots s using payment_requests r
               where r.id = s.payment_request_id and r.status <> 'awaiting_approval' and r.decided_at < %s""",
            (now - SCREENSHOT_RETENTION,),
        ).rowcount
        connection.execute(
            "delete from payment_amount_holds where expires_at < %s and (used_at is null or used_at < %s)",
            (now - HOLD_RETENTION, now - HOLD_RETENTION),
        )
        return {"expired_requests": expired, "deleted_screenshots": purged}

    def purge(self, now: datetime | None = None) -> dict[str, int]:
        with self._connect() as connection:
            return self.housekeeping(connection, now)

    # ------------------------------------------------------------------------------------ public

    def options(self) -> dict:
        with self._connect() as connection:
            settings = connection.execute(SETTINGS_SELECT).fetchone()
            plans = connection.execute(
                """select id as plan_id, kind, tier, label, price_idr, test_date from payment_plans
                   where active and (test_date is null or test_date >= current_date)
                   order by kind, tier, test_date nulls first, price_idr"""
            ).fetchall()
        ready = method_ready(settings)
        bank = settings["payment_method"] == "bank_transfer"
        return {
            "payments_open": ready and bool(plans),
            "payment_method": settings["payment_method"],
            "bank": {"bank_name": settings["bank_name"], "account_number": settings["bank_account_number"],
                     "account_holder": settings["bank_account_holder"], "note": settings["bank_note"]}
            if bank and ready else None,
            "qris_version": settings["qris_sha256"][:12] if settings["qris_sha256"] and not bank else None,
            "plans": plans,
            "notice_version": PRIVACY_NOTICE_VERSION,
            "overseas_details": settings["overseas_details"] if settings["overseas_enabled"] else None,
        }

    def qris_image(self) -> tuple[bytes, str]:
        with self._connect() as connection:
            row = connection.execute("select qris_image, qris_media_type from payment_settings where id").fetchone()
        if row["qris_image"] is None:
            raise PaymentError("payments_not_open", "Payments are not open yet.", 404)
        return bytes(row["qris_image"]), row["qris_media_type"]

    def submit(self, body: PaymentSubmission, image: bytes) -> dict:
        payment_id = uuid4()
        token = status_token(self.secret, payment_id) if body.parent_email else secrets.token_urlsafe(32)
        with self._connect() as connection:
            self.housekeeping(connection)
            self._open_settings(connection, body.payment_method)
            plan = connection.execute(
                """select * from payment_plans where id = %s and active
                   and (test_date is null or test_date >= current_date)""",
                (body.plan_id,),
            ).fetchone()
            if plan is None:
                raise PaymentError("plan_unavailable", "That plan is no longer available. Reload the page.", 409)
            if plan["tier"] == "practice_tutor" and not body.agreed_tutor:
                raise PaymentError("tutor_agreement_required", "Tick the box about the AI tutor first.", 422)
            connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))",
                               (f"payment-email:{body.child_email}",))
            pending = connection.execute(
                "select count(*) as n from payment_requests where child_email = %s and status = 'awaiting_approval'",
                (body.child_email,),
            ).fetchone()["n"]
            if pending >= MAX_PENDING_PER_EMAIL:
                raise PaymentError(
                    "too_many_pending",
                    "There are already payments waiting for this email. We will check them soon.",
                    409,
                )
            code, amount = self._use_hold(connection, body.amount_hold_token, plan["id"], None) \
                or (None, plan["price_idr"])
            row = connection.execute(
                """insert into payment_requests (id, status_token_sha256, reference, child_email, parent_name,
                       parent_whatsapp, parent_email, birth_month, parent_agreed_on, parent_notice_version, plan_id,
                       plan_kind, plan_tier, plan_label, test_date, amount_idr, amount_code, payment_method,
                       agreed_tutor, submitted_at)
                   values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, now())
                   returning id, reference""",
                (payment_id, _digest(token), _reference(), body.child_email, body.parent_name, body.parent_whatsapp,
                 body.parent_email, f"{body.parent_agreement.birth_month}-01", body.parent_agreement.agreed_on,
                 PRIVACY_NOTICE_VERSION, plan["id"], plan["kind"], plan["tier"], plan["label"], plan["test_date"],
                 amount, code, body.payment_method, body.agreed_tutor),
            ).fetchone()
            self._store_screenshot(connection, row["id"], body.screenshot.media_type, image)
        return {"status_token": token, "reference": row["reference"]}

    @staticmethod
    def _open_settings(connection, method: str) -> dict:
        settings = connection.execute(SETTINGS_SELECT).fetchone()
        if not method_ready(settings):
            raise PaymentError("payments_not_open", "Payments are not open yet.", 409)
        if method == "overseas_transfer" and not settings["overseas"]:
            raise PaymentError("overseas_unavailable", "Paying from outside Indonesia isn't offered right now.", 409)
        return settings

    @staticmethod
    def _taken(connection, plan_id, now: datetime, exclude_hold=None) -> tuple[set[int], set[int]]:
        """Codes used by this plan's open payments and live holds, and the amounts every open payment or live hold
        asks for. A rejected payment stays open while the parent can still send a new screenshot."""
        rows = connection.execute(
            """select plan_id, amount_code, amount_idr from payment_requests
               where status in ('awaiting_approval', 'rejected')
               union all
               select plan_id, amount_code, amount_idr from payment_amount_holds
               where used_at is null and expires_at > %s and id is distinct from %s""",
            (now, exclude_hold),
        ).fetchall()
        codes = {row["amount_code"] for row in rows if row["plan_id"] == plan_id and row["amount_code"] is not None}
        return codes, {row["amount_idr"] for row in rows}

    def amount_hold(self, body: AmountRequest, now: datetime | None = None, holder: str | None = None) -> dict:
        """The unique amount to pay for a plan (or an upgrade to it), held for the parent for three days.

        Sending the hold the page already has keeps the same amount, unless the price changed or the code went to
        someone else after the hold ran out. `holder` is an opaque digest of who asked: asking again for the same
        plan reuses their live hold, and one holder keeps at most MAX_HOLDS_PER_HOLDER live holds.
        """
        now = now or datetime.now(UTC)
        with self._connect() as connection:
            self.housekeeping(connection, now)
            self._open_settings(connection, "qris")
            plan = connection.execute(
                """select * from payment_plans where id = %s and active
                   and (test_date is null or test_date >= current_date)""",
                (body.plan_id,),
            ).fetchone()
            if plan is None:
                raise PaymentError("plan_unavailable", "That plan is no longer available. Reload the page.", 409)
            upgrade_of, base = None, plan["price_idr"]
            if body.upgrade_token:
                root = self._root(connection, body.upgrade_token)
                current = self.current_plan(connection, root["id"], now)
                if current is None:
                    raise PaymentError("upgrade_plan_ended", "This plan isn't active, so there is nothing to upgrade.", 409)
                try:
                    base = quote_upgrade(current, self._target(plan), now).amount_idr
                except UpgradeNotAllowed as exc:
                    raise PaymentError(exc.code, str(exc), 409) from exc
                upgrade_of = root["id"]
            # One family at a time picks a code, so two pages never get the same amount.
            connection.execute("select pg_advisory_xact_lock(hashtextextended('payment-amount-codes', 0))")
            expires = now + HOLD_LIFETIME
            if body.hold_token:
                hold = connection.execute(
                    "select * from payment_amount_holds where hold_token_sha256 = %s and used_at is null for update",
                    (_digest(body.hold_token),),
                ).fetchone()
                if hold and hold["plan_id"] == plan["id"] and hold["upgrade_of"] == upgrade_of \
                        and hold["amount_idr"] - hold["amount_code"] == base:
                    codes, amounts = self._taken(connection, plan["id"], now, hold["id"])
                    if hold["amount_code"] not in codes and hold["amount_idr"] not in amounts:
                        connection.execute("update payment_amount_holds set expires_at = %s where id = %s",
                                           (expires, hold["id"]))
                        return {"hold_token": body.hold_token, "amount_code": hold["amount_code"],
                                "base_amount_idr": base, "amount_idr": hold["amount_idr"], "expires_at": expires}
            if holder:
                reused = self._reuse_holder_hold(connection, holder, plan["id"], upgrade_of, base, now, expires)
                if reused:
                    return reused
                live = connection.execute(
                    """select count(*) as n from payment_amount_holds
                       where holder_sha256 = %s and used_at is null and expires_at > %s""",
                    (holder, now),
                ).fetchone()["n"]
                if live >= MAX_HOLDS_PER_HOLDER:
                    raise PaymentError("too_many_amount_holds",
                                       "You already have amounts waiting to be paid. Pay one of those, or try "
                                       "again in a few days.", 429)
            codes, amounts = self._taken(connection, plan["id"], now)
            code = pick_amount_code(base, codes, amounts)
            if code is None:
                raise PaymentError("amount_codes_busy",
                                   "Many families are paying right now. Please try again in an hour.", 503)
            token = secrets.token_urlsafe(32)
            connection.execute(
                """insert into payment_amount_holds (hold_token_sha256, plan_id, upgrade_of, amount_code, amount_idr,
                       expires_at, holder_sha256) values (%s, %s, %s, %s, %s, %s, %s)""",
                (_digest(token), plan["id"], upgrade_of, code, base + code, expires, holder),
            )
        return {"hold_token": token, "amount_code": code, "base_amount_idr": base, "amount_idr": base + code,
                "expires_at": expires}

    def _reuse_holder_hold(self, connection, holder: str, plan_id, upgrade_of, base: int, now: datetime,
                           expires: datetime) -> dict | None:
        """The holder's live hold for this plan, extended and given a new token (only digests are stored, so the
        old token cannot be returned). None when they have none whose code is still free."""
        hold = connection.execute(
            """select * from payment_amount_holds
               where holder_sha256 = %s and plan_id = %s and upgrade_of is not distinct from %s
                 and amount_idr - amount_code = %s and used_at is null and expires_at > %s
               order by created_at desc limit 1 for update""",
            (holder, plan_id, upgrade_of, base, now),
        ).fetchone()
        if hold is None:
            return None
        codes, amounts = self._taken(connection, plan_id, now, hold["id"])
        if hold["amount_code"] in codes or hold["amount_idr"] in amounts:
            return None
        token = secrets.token_urlsafe(32)
        connection.execute("update payment_amount_holds set hold_token_sha256 = %s, expires_at = %s where id = %s",
                           (_digest(token), expires, hold["id"]))
        return {"hold_token": token, "amount_code": hold["amount_code"], "base_amount_idr": base,
                "amount_idr": hold["amount_idr"], "expires_at": expires}

    @staticmethod
    def _use_hold(connection, token: str | None, plan_id, upgrade_of) -> tuple[int, int] | None:
        """The code and exact amount of the hold the page showed, marked used. A hold that ran out still counts:
        the parent may already have paid that amount. Admin flags it if another payment now asks the same."""
        if not token:
            return None
        hold = connection.execute(
            "select * from payment_amount_holds where hold_token_sha256 = %s for update", (_digest(token),)
        ).fetchone()
        if hold is None or hold["used_at"] is not None or hold["plan_id"] != plan_id \
                or hold["upgrade_of"] != upgrade_of:
            raise PaymentError("amount_hold_invalid",
                               "The amount to pay has changed. Reload the page to see the new amount.", 409)
        connection.execute("update payment_amount_holds set used_at = now() where id = %s", (hold["id"],))
        return hold["amount_code"], hold["amount_idr"]

    @staticmethod
    def _store_screenshot(connection, payment_id, media_type: str, image: bytes) -> None:
        connection.execute(
            "insert into payment_screenshots (payment_request_id, media_type, content, sha256) values (%s, %s, %s, %s)",
            (payment_id, media_type, image, hashlib.sha256(image).hexdigest()),
        )

    def _by_token(self, connection, token: str, *, lock: bool = False) -> dict:
        row = connection.execute(
            "select * from payment_requests where status_token_sha256 = %s" + (" for update" if lock else ""),
            (_digest(token),),
        ).fetchone()
        if row is None or self._link_expired(connection, row):
            raise PaymentError("payment_not_found", "This status link is not valid.", 404)
        return row

    @staticmethod
    def _link_expired(connection, row: dict, now: datetime | None = None) -> bool:
        """A status link shows the child's email, the parent's name and the onboarding code, so it stops
        working STATUS_LINK_LIFETIME after the payment is closed (security audit L3, Jan 2027). An open or
        rejected payment never expires here; an approved one lasts while any access it bought lasts, so the
        parent can still upgrade, and for STATUS_LINK_LIFETIME after that."""
        if row["status"] in ("awaiting_approval", "rejected"):
            return False
        now = now or datetime.now(UTC)
        root = row["upgrade_of"] or row["id"]
        last = connection.execute(
            """select max(g.ends_at) as ends_at from payment_access_grants g
               join payment_requests r on r.id = g.payment_request_id
               where (r.id = %(root)s or r.upgrade_of = %(root)s) and g.revoked_at is null""",
            {"root": root},
        ).fetchone()["ends_at"]
        closed = max(filter(None, (row["decided_at"], last)), default=None)
        return closed is not None and closed + STATUS_LINK_LIFETIME < now

    def status(self, token: str) -> dict:
        with self._connect() as connection:
            self.housekeeping(connection)
            return self._status_view(connection, self._by_token(connection, token))

    def reupload(self, token: str, media_type: str, image: bytes) -> dict:
        with self._connect() as connection:
            row = self._by_token(connection, token, lock=True)
            if row["status"] not in ("rejected", "awaiting_approval"):
                raise PaymentError("payment_not_open", "This payment can no longer take a new screenshot.", 409)
            if connection.execute(
                "select count(*) as n from payment_screenshots where payment_request_id = %s", (row["id"],)
            ).fetchone()["n"] >= 5:
                raise PaymentError("too_many_screenshots", "Please write to nextscholar1@gmail.com instead.", 409)
            self._store_screenshot(connection, row["id"], media_type, image)
            row = connection.execute(
                """update payment_requests set status = 'awaiting_approval', rejection_reason = null,
                       decided_at = null, decided_by = null, submitted_at = now(), updated_at = now()
                   where id = %s returning *""",
                (row["id"],),
            ).fetchone()
            return self._status_view(connection, row)

    @staticmethod
    def _reference_of(connection, payment_id) -> str | None:
        if payment_id is None:
            return None
        return connection.execute("select reference from payment_requests where id = %s", (payment_id,)).fetchone()["reference"]

    def _status_view(self, connection, row: dict) -> dict:
        grant = connection.execute(
            "select starts_at, ends_at, revoked_at from payment_access_grants where payment_request_id = %s",
            (row["id"],),
        ).fetchone()
        code = None
        if row["status"] == "approved" and row["invitation_id"]:
            invitation = connection.execute(
                "select use_count, revoked_at, expires_at from beta_invitations where id = %s", (row["invitation_id"],)
            ).fetchone()
            if invitation and not invitation["use_count"] and invitation["revoked_at"] is None \
                    and invitation["expires_at"] > datetime.now(UTC):
                code = onboarding_code(self.secret, row["id"], row["invitation_generation"])
        active_grant = grant if grant and grant["revoked_at"] is None else None
        return {
            "reference": row["reference"],
            "status": row["status"],
            "plan_kind": row["plan_kind"],
            "plan_tier": row["plan_tier"],
            "plan_label": row["plan_label"],
            "test_date": row["test_date"],
            "amount_idr": row["amount_idr"],
            "upgrade_of_reference": self._reference_of(connection, row["upgrade_of"]),
            "child_email": row["child_email"],
            "parent_name": row["parent_name"],
            "created_at": row["created_at"],
            "submitted_at": row["submitted_at"],
            "decided_at": row["decided_at"],
            "rejection_reason": row["rejection_reason"],
            "access_starts_at": active_grant["starts_at"] if active_grant else None,
            "access_ends_at": active_grant["ends_at"] if active_grant else None,
            "onboarding_code": code,
        }

    # ------------------------------------------------------------------------------------ admin

    def _admin_view(self, row: dict) -> dict:
        invitation_status = None
        if row["invitation_id"]:
            if row["invitation_uses"]:
                invitation_status = "used"
            elif row["invitation_revoked_at"] is not None:
                invitation_status = "revoked"
            elif row["invitation_expires_at"] <= datetime.now(UTC):
                invitation_status = "expired"
            else:
                invitation_status = "waiting"
        return {
            "payment_id": row["id"],
            "reference": row["reference"],
            "status": row["status"],
            "child_email": row["child_email"],
            "parent_name": row["parent_name"],
            "parent_whatsapp": row["parent_whatsapp"],
            "parent_email": row["parent_email"],
            "email_status": row["email_status"],
            "email_kind": row["email_kind"],
            "email_updated_at": row["email_updated_at"],
            "plan_kind": row["plan_kind"],
            "plan_tier": row["plan_tier"],
            "plan_label": row["plan_label"],
            "test_date": row["test_date"],
            "amount_idr": row["amount_idr"],
            "amount_code": row["amount_code"],
            "duplicate_amount": row["duplicate_amount"],
            "upgrade_of_reference": row["upgrade_of_reference"],
            "payment_method": row["payment_method"],
            "birth_month": row["birth_month"].strftime("%Y-%m") if row["birth_month"] else None,
            "parent_agreed_on": row["parent_agreed_on"],
            "has_account": row["account_id"] is not None,
            "student_name": row["student_name"],
            "invitation_status": invitation_status,
            "onboarding_code": onboarding_code(self.secret, row["id"], row["invitation_generation"])
            if invitation_status == "waiting" else None,
            "created_at": row["created_at"],
            "submitted_at": row["submitted_at"],
            "decided_at": row["decided_at"],
            "decided_by_email": row["decided_by_email"],
            "approved_at": row["approved_at"],
            "approved_by_email": row["approved_by_email"],
            "rejection_reason": row["rejection_reason"],
            "admin_note": row["admin_note"],
            "screenshot_count": row["screenshot_count"],
            "duplicate_screenshot": row["duplicate_screenshot"],
            "other_pending_for_email": row["other_pending_for_email"],
            "access_starts_at": row["access_starts_at"],
            "access_ends_at": row["access_ends_at"],
            "access_revoked_at": row["access_revoked_at"],
        }

    def _admin_row(self, connection, payment_id: UUID | str) -> dict:
        row = connection.execute(ADMIN_SELECT + " where r.id = %s", (payment_id,)).fetchone()
        if row is None:
            raise PaymentError("payment_not_found", "No payment with that id.", 404)
        return self._admin_view(row)

    def list_payments(self, status: str | None, limit: int = 300) -> dict:
        with self._connect() as connection:
            self.housekeeping(connection)
            rows = connection.execute(
                ADMIN_SELECT + """ where %(status)s::text is null or r.status = %(status)s
                   order by (r.status = 'awaiting_approval') desc, coalesce(r.submitted_at, r.created_at) limit %(limit)s""",
                {"status": status, "limit": limit},
            ).fetchall()
        return {"payments": [self._admin_view(row) for row in rows]}

    def screenshot(self, payment_id: UUID) -> tuple[bytes, str]:
        with self._connect() as connection:
            row = connection.execute(
                """select content, media_type from payment_screenshots where payment_request_id = %s
                   order by uploaded_at desc limit 1""",
                (payment_id,),
            ).fetchone()
        if row is None:
            raise PaymentError("screenshot_not_found", "No screenshot is kept for this payment.", 404)
        return bytes(row["content"]), row["media_type"]

    def _lock(self, connection, payment_id: UUID) -> dict:
        row = connection.execute("select * from payment_requests where id = %s for update", (payment_id,)).fetchone()
        if row is None:
            raise PaymentError("payment_not_found", "No payment with that id.", 404)
        return row

    @staticmethod
    def _audit(connection, admin: AuthenticatedLearner, action: str, request_id: str, *,
               payment_id=None, plan_id=None, details: dict | None = None) -> None:
        connection.execute(
            """insert into payment_admin_events (actor_id, action, payment_request_id, plan_id, details, request_id)
               values (%s, %s, %s, %s, %s, %s)""",
            (admin.learner_id, action, payment_id, plan_id, Jsonb(details or {}), request_id),
        )

    @staticmethod
    def _revoke_unused_invitation(connection, admin: AuthenticatedLearner, invitation_id, request_id: str,
                                  reason: str) -> None:
        """Revoke a payment's sign-up code that was never used, with the same audit line as a staff revoke."""
        revoked = connection.execute(
            """update beta_invitations set revoked_at = now()
               where id = %s and use_count = 0 and revoked_at is null returning id""",
            (invitation_id,),
        ).fetchone()
        if revoked is not None:
            connection.execute(
                """insert into beta_audit_events (event_type, actor_user_id, invitation_id, request_id, metadata)
                   values ('invitation_revoked', %s, %s, %s, %s)""",
                (admin.learner_id, invitation_id, request_id, Jsonb({"payment_action": reason})),
            )

    @staticmethod
    def _student_for(connection, email: str):
        row = connection.execute(
            "select id from profiles where lower(btrim(email)) = %s and role = 'student' limit 1", (email,)
        ).fetchone()
        return row["id"] if row else None

    @staticmethod
    def _current_end(connection, student_id, email: str, now: datetime) -> datetime | None:
        rows = connection.execute(
            """select starts_at, ends_at from payment_access_grants
               where (child_email = %s or student_id = %s) and revoked_at is null and ends_at > %s
               order by starts_at""",
            (email, student_id, now),
        ).fetchall()
        end = None
        for row in rows:
            if row["starts_at"] > (end or now):
                break
            end = max(end or now, row["ends_at"])
        return end

    def grant_window(self, connection, row: dict, student_id, now: datetime) -> tuple[datetime, datetime]:
        """Monthly: one month from approval, or from the end of the child's current paid access.
        Until the test: from now until the end of the test date."""
        if row["plan_kind"] == "monthly":
            start = self._current_end(connection, student_id, row["child_email"], now) or now
            return start, add_month(start)
        ends = end_of_day(row["test_date"], self.timezone)
        if ends <= now:
            raise PaymentError("test_date_passed", "The test date for this plan has passed.", 409)
        return now, ends

    # ------------------------------------------------------------------------------------ upgrades

    @staticmethod
    def current_plan(connection, root_id, now: datetime) -> CurrentPlan | None:
        """The plan a first payment opened, with the upgrades approved on it, or None when it has no live access."""
        rows = connection.execute(
            """select r.id, r.upgrade_of, r.plan_kind, r.plan_tier, r.amount_idr, r.amount_code, g.starts_at, g.ends_at
               from payment_requests r join payment_access_grants g on g.payment_request_id = r.id
               where (r.id = %s or r.upgrade_of = %s) and r.status = 'approved' and g.revoked_at is null
               order by r.decided_at, r.created_at""",
            (root_id, root_id),
        ).fetchall()
        if not any(row["upgrade_of"] is None for row in rows):
            return None  # The first payment itself is not approved, or was refunded.
        plan = CurrentPlan(
            kind=rows[-1]["plan_kind"],
            tier=max((row["plan_tier"] for row in rows), key=TIER_RANK.__getitem__),
            # The unique codes are for matching bank statements, not part of the price.
            paid_idr=sum(row["amount_idr"] - (row["amount_code"] or 0) for row in rows),
            starts_at=min(row["starts_at"] for row in rows),
            ends_at=max(row["ends_at"] for row in rows),
        )
        return plan if plan.ends_at > now else None

    def _target(self, plan: dict) -> TargetPlan:
        ends = end_of_day(plan["test_date"], self.timezone) if plan["kind"] == "until_test" else None
        return TargetPlan(kind=plan["kind"], tier=plan["tier"], price_idr=plan["price_idr"], ends_at=ends)

    def _root(self, connection, token: str, *, lock: bool = False) -> dict:
        row = self._by_token(connection, token)
        root_id = row["upgrade_of"] or row["id"]
        return connection.execute(
            "select * from payment_requests where id = %s" + (" for update" if lock else ""), (root_id,)
        ).fetchone()

    def upgrade_options(self, token: str, now: datetime | None = None) -> dict:
        now = now or datetime.now(UTC)
        with self._connect() as connection:
            root = self._root(connection, token)
            current = self.current_plan(connection, root["id"], now)
            pending = connection.execute(
                """select reference from payment_requests where upgrade_of = %s and status = 'awaiting_approval'
                   limit 1""",
                (root["id"],),
            ).fetchone()
            empty = {"current_tier": None, "current_kind": None, "access_ends_at": None, "offers": [],
                     "pending_reference": pending["reference"] if pending else None}
            if current is None:
                return {**empty, "reason": "This plan isn't active, so there is nothing to upgrade."}
            plans = connection.execute(
                """select * from payment_plans where active and (test_date is null or test_date >= current_date)
                   order by kind, tier, price_idr"""
            ).fetchall()
        offers = []
        for plan in plans:
            try:
                quote = quote_upgrade(current, self._target(plan), now)
            except UpgradeNotAllowed:
                continue
            offers.append({"plan_id": plan["id"], "label": plan["label"], "kind": plan["kind"], "tier": plan["tier"],
                           "price_idr": plan["price_idr"], "amount_idr": quote.amount_idr,
                           "months_left": quote.months_left, "access_ends_at": quote.ends_at})
        return {**empty, "current_tier": current.tier, "current_kind": current.kind,
                "access_ends_at": current.ends_at, "offers": offers,
                "reason": None if offers else "You already have the biggest plan."}

    def submit_upgrade(self, body: UpgradeSubmission, image: bytes, now: datetime | None = None) -> dict:
        now = now or datetime.now(UTC)
        payment_id = uuid4()
        with self._connect() as connection:
            self.housekeeping(connection)
            root = self._root(connection, body.token, lock=True)
            self._open_settings(connection, body.payment_method)
            plan = connection.execute(
                """select * from payment_plans where id = %s and active
                   and (test_date is null or test_date >= current_date)""",
                (body.plan_id,),
            ).fetchone()
            if plan is None:
                raise PaymentError("plan_unavailable", "That plan is no longer available. Reload the page.", 409)
            if plan["tier"] == "practice_tutor" and not body.agreed_tutor:
                raise PaymentError("tutor_agreement_required", "Tick the box about the AI tutor first.", 422)
            if connection.execute(
                "select 1 from payment_requests where upgrade_of = %s and status = 'awaiting_approval'", (root["id"],)
            ).fetchone():
                raise PaymentError("upgrade_pending", "An upgrade is already waiting for us to check it.", 409)
            current = self.current_plan(connection, root["id"], now)
            if current is None:
                raise PaymentError("upgrade_plan_ended", "This plan isn't active, so there is nothing to upgrade.", 409)
            try:
                quote = quote_upgrade(current, self._target(plan), now)
            except UpgradeNotAllowed as exc:
                raise PaymentError(exc.code, str(exc), 409) from exc
            token = status_token(self.secret, payment_id) if root["parent_email"] else secrets.token_urlsafe(32)
            code, amount = self._use_hold(connection, body.amount_hold_token, plan["id"], root["id"]) \
                or (None, quote.amount_idr)
            row = connection.execute(
                """insert into payment_requests (id, status_token_sha256, reference, child_email, parent_name,
                       parent_whatsapp, parent_email, birth_month, parent_agreed_on, parent_notice_version, plan_id,
                       plan_kind, plan_tier, plan_label, test_date, amount_idr, amount_code, payment_method,
                       upgrade_of, agreed_tutor, submitted_at)
                   values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, now())
                   returning id, reference""",
                (payment_id, _digest(token), _reference(), root["child_email"], root["parent_name"],
                 root["parent_whatsapp"], root["parent_email"], root["birth_month"], root["parent_agreed_on"],
                 root["parent_notice_version"], plan["id"], plan["kind"], plan["tier"], plan["label"],
                 plan["test_date"], amount, code, body.payment_method, root["id"], body.agreed_tutor),
            ).fetchone()
            self._store_screenshot(connection, row["id"], body.screenshot.media_type, image)
        return {"status_token": token, "reference": row["reference"]}

    def upgrade_window(self, connection, row: dict, now: datetime) -> tuple[datetime, datetime]:
        """An approved upgrade opens its tier from now until the plan's end date (or the test, from monthly)."""
        current = self.current_plan(connection, row["upgrade_of"], now)
        if current is None:
            raise PaymentError("upgrade_plan_ended", "The plan this upgrades has ended or was refunded.", 409)
        plan = connection.execute("select * from payment_plans where id = %s", (row["plan_id"],)).fetchone()
        target = self._target({**plan, "kind": row["plan_kind"], "tier": row["plan_tier"],
                               "test_date": row["test_date"]})
        try:
            quote = quote_upgrade(current, target, now)
        except UpgradeNotAllowed as exc:
            if exc.code != "upgrade_nothing_to_pay":
                raise PaymentError(exc.code, str(exc), 409) from exc
            # The price was fixed when the parent paid; only the window matters now.
            start = max(now, current.starts_at)
            ends = target.ends_at if target.kind != current.kind and target.ends_at else current.ends_at
            return start, ends
        return quote.starts_at, quote.ends_at

    def _invite(self, connection, admin: AuthenticatedLearner, row: dict, request_id: str) -> dict:
        """The same student invitation admins create today, carrying the parent agreement from the form."""
        generation = row["invitation_generation"] + 1
        body = CreateInvitationRequest(
            participant="student",
            parent_agreement=ParentAgreement(
                birth_month=row["birth_month"].strftime("%Y-%m"), agreed_on=row["parent_agreed_on"]
            ),
            email=row["child_email"],
            target_track=PAYMENT_TRACK,
            expires_days=INVITATION_DAYS,
            free_beta=False,
        )
        try:
            invitation = PostgresBetaOperationsRepository(self.database_url).insert_invitation(
                connection, admin, body, request_id, raw_code=onboarding_code(self.secret, row["id"], generation)
            )
        except BetaOperationsError as exc:
            raise PaymentError(exc.code, str(exc), exc.status) from exc
        return connection.execute(
            """update payment_requests set invitation_id = %s, invitation_generation = %s, updated_at = now()
               where id = %s returning *""",
            (invitation["invitation_id"], generation, row["id"]),
        ).fetchone()

    @staticmethod
    def _queue_email(connection, row: dict, kind: EmailKind, notify: bool) -> None:
        """Mark an email as pending in the decision's transaction; it is sent after commit."""
        if notify and row.get("parent_email"):
            connection.execute(
                """update payment_requests set email_status = 'pending', email_kind = %s, email_updated_at = now()
                   where id = %s""",
                (kind, row["id"]),
            )

    def email_for(self, payment_id: UUID | str, kind: EmailKind, web_url: str | None) -> OutgoingEmail | None:
        """The email for a decision that is still pending, or None when there is nothing to send."""
        with self._connect() as connection:
            row = connection.execute(
                "select * from payment_requests where id = %s", (payment_id,)
            ).fetchone()
            if (row is None or not row["parent_email"] or row["email_status"] != "pending"
                    or row["email_kind"] != kind):
                return None
            if kind == "approved":
                if row["status"] != "approved":
                    return None
                view = self._status_view(connection, row)
                signup_url = signup_link(web_url, view["onboarding_code"])
                if self.receipt_template and (signup_url or web_url):
                    # The receipt (React Email template, Bahasa and English, with an HTML version). Behind the
                    # parent-emails switch (ASEAN_ACADEMY_RENEWAL_EMAILS_ENABLED) so live approval emails are
                    # unchanged until the team turns it on.
                    content = receipt_email(
                        reference=row["reference"], plan_label=row["plan_label"], amount_idr=row["amount_idr"],
                        approved_at=row["decided_at"], access_ends_at=view["access_ends_at"],
                        timezone=self.timezone, child_email=row["child_email"],
                        signin_url=signup_url or web_url,
                    )
                else:
                    content = approved_email(
                        reference=row["reference"], plan_label=row["plan_label"],
                        access_ends_at=view["access_ends_at"], timezone=self.timezone,
                        child_email=row["child_email"], signup_url=signup_url, web_url=web_url,
                    )
            else:
                if row["status"] != "rejected":
                    return None
                token = status_token(self.secret, row["id"])
                # Only a status token derived at submission can be rebuilt; older links stay with the parent.
                link = parent_status_link(web_url, token) if _digest(token) == row["status_token_sha256"] else None
                content = rejected_email(reference=row["reference"], reason=row["rejection_reason"], status_url=link)
        return build_email(row["parent_email"], content)

    def record_email(self, payment_id: UUID | str, kind: EmailKind, outcome: str) -> None:
        with self._connect() as connection:
            connection.execute(
                """update payment_requests set email_status = %s, email_updated_at = now()
                   where id = %s and email_kind = %s and email_status = 'pending'""",
                (outcome, payment_id, kind),
            )

    def _activate(self, connection, admin, row: dict, request_id: str, *, note: str | None = None,
                  notify: bool = False) -> None:
        now = datetime.now(UTC)
        connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))",
                           (f"payment-email:{row['child_email']}",))
        student_id = self._student_for(connection, row["child_email"])
        if row["upgrade_of"] is not None:
            starts, ends = self.upgrade_window(connection, row, now)
        else:
            starts, ends = self.grant_window(connection, row, student_id, now)
        row = connection.execute(
            """update payment_requests set status = 'approved', decided_by = %s, decided_at = %s,
                   student_id = %s, admin_note = coalesce(%s, admin_note), rejection_reason = null, updated_at = now()
               where id = %s returning *""",
            (admin.learner_id, now, student_id, note, row["id"]),
        ).fetchone()
        connection.execute(
            """insert into payment_access_grants (student_id, child_email, payment_request_id, starts_at, ends_at, tier)
               values (%s, %s, %s, %s, %s, %s)""",
            (student_id, row["child_email"], row["id"], starts, ends, row["plan_tier"]),
        )
        # An upgrade adds to a plan the child already has: its first payment made the invitation.
        if student_id is None and row["upgrade_of"] is None:
            self._invite(connection, admin, row, request_id)
        self._queue_email(connection, row, "approved", notify)

    def approve(self, admin, payment_id: UUID, request_id: str, *, notify: bool = False) -> dict:
        with self._connect() as connection:
            row = self._lock(connection, payment_id)
            if row["status"] != "awaiting_approval":
                raise PaymentError("payment_not_awaiting", "Only a payment awaiting approval can be approved.", 409)
            self._activate(connection, admin, row, request_id, notify=notify)
            self._audit(connection, admin, "approve", request_id, payment_id=payment_id)
            return self._admin_row(connection, payment_id)

    def mark_paid(self, admin, payment_id: UUID, note: str, request_id: str, *, notify: bool = False) -> dict:
        with self._connect() as connection:
            row = self._lock(connection, payment_id)
            if row["status"] not in ("awaiting_approval", "rejected", "expired"):
                raise PaymentError("payment_not_open", "This payment is already approved or refunded.", 409)
            self._activate(connection, admin, row, request_id, note=note, notify=notify)
            self._audit(connection, admin, "mark_paid", request_id, payment_id=payment_id, details={"note": note})
            return self._admin_row(connection, payment_id)

    def reject(self, admin, payment_id: UUID, reason: str, request_id: str, *, notify: bool = False) -> dict:
        with self._connect() as connection:
            row = self._lock(connection, payment_id)
            if row["status"] != "awaiting_approval":
                raise PaymentError("payment_not_awaiting", "Only a payment awaiting approval can be rejected.", 409)
            connection.execute(
                """update payment_requests set status = 'rejected', rejection_reason = %s, decided_by = %s,
                       decided_at = now(), updated_at = now() where id = %s""",
                (reason.strip(), admin.learner_id, payment_id),
            )
            self._queue_email(connection, row, "rejected", notify)
            self._audit(connection, admin, "reject", request_id, payment_id=payment_id, details={"reason": reason})
            return self._admin_row(connection, payment_id)

    def refund(self, admin, payment_id: UUID, note: str | None, request_id: str) -> dict:
        with self._connect() as connection:
            row = self._lock(connection, payment_id)
            if row["status"] != "approved":
                raise PaymentError("payment_not_approved", "Only an approved payment can be refunded.", 409)
            connection.execute(
                """update payment_requests set status = 'refunded', decided_by = %s, decided_at = now(),
                       admin_note = coalesce(%s, admin_note), updated_at = now() where id = %s""",
                (admin.learner_id, note, payment_id),
            )
            connection.execute(
                "update payment_access_grants set revoked_at = now() where payment_request_id = %s and revoked_at is null",
                (payment_id,),
            )
            # An unused sign-up code for a refunded payment must not let the child in.
            if row["invitation_id"]:
                self._revoke_unused_invitation(connection, admin, row["invitation_id"], request_id, "refund")
            self._audit(connection, admin, "refund", request_id, payment_id=payment_id, details={"note": note})
            return self._admin_row(connection, payment_id)

    def correct_email(self, admin, payment_id: UUID, email: str, request_id: str) -> dict:
        """Fix a mistyped child email before or after approval. Access and the invitation follow it."""
        with self._connect() as connection:
            row = self._lock(connection, payment_id)
            old = row["child_email"]
            if old.startswith("deleted-"):
                raise PaymentError("payment_child_erased", "The child's account was erased.", 409)
            if old == email:
                return self._admin_row(connection, payment_id)
            for value in sorted((old, email)):
                connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"payment-email:{value}",))
            student_id = self._student_for(connection, email) if row["status"] == "approved" else None
            row = connection.execute(
                """update payment_requests set child_email = %s, student_id = %s, updated_at = now()
                   where id = %s returning *""",
                (email, student_id, payment_id),
            ).fetchone()
            connection.execute(
                "update payment_access_grants set child_email = %s, student_id = %s where payment_request_id = %s",
                (email, student_id, payment_id),
            )
            if row["invitation_id"]:
                self._revoke_unused_invitation(connection, admin, row["invitation_id"], request_id, "email_correct")
                connection.execute("update payment_requests set invitation_id = null where id = %s", (payment_id,))
                row = {**row, "invitation_id": None}
            if row["status"] == "approved" and student_id is None:
                self._invite(connection, admin, row, request_id)
            self._audit(connection, admin, "email_correct", request_id, payment_id=payment_id,
                        details={"from_sha256": _digest(old), "to_sha256": _digest(email)})
            return self._admin_row(connection, payment_id)

    def manual(self, admin, body: ManualPayment, request_id: str, *, notify: bool = False) -> dict:
        """A payment that arrived another way (bank transfer, cash): recorded and approved, no screenshot."""
        token = secrets.token_urlsafe(32)
        with self._connect() as connection:
            plan = connection.execute("select * from payment_plans where id = %s", (body.plan_id,)).fetchone()
            if plan is None:
                raise PaymentError("plan_not_found", "No plan with that id.", 404)
            row = connection.execute(
                """insert into payment_requests (status_token_sha256, reference, child_email, parent_name,
                       parent_whatsapp, parent_email, birth_month, parent_agreed_on, parent_notice_version, plan_id,
                       plan_kind, plan_tier, plan_label, test_date, amount_idr, created_by)
                   values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning *""",
                (_digest(token), _reference(), body.child_email, body.parent_name, body.parent_whatsapp,
                 body.parent_email, f"{body.parent_agreement.birth_month}-01", body.parent_agreement.agreed_on,
                 PRIVACY_NOTICE_VERSION, plan["id"], plan["kind"], plan["tier"], plan["label"], plan["test_date"],
                 plan["price_idr"], admin.learner_id),
            ).fetchone()
            self._activate(connection, admin, row, request_id, note=body.note, notify=notify)
            self._audit(connection, admin, "manual_payment", request_id, payment_id=row["id"],
                        details={"note": body.note})
            return {"payment": self._admin_row(connection, row["id"]), "status_token": token}

    def export_csv(self) -> str:
        with self._connect() as connection:
            rows = connection.execute(ADMIN_SELECT + " order by r.created_at").fetchall()
        out = io.StringIO()
        writer = csv.writer(out)
        columns = ["reference", "status", "created_at", "submitted_at", "decided_at", "decided_by_email",
                   "child_email", "parent_name", "parent_whatsapp", "parent_email", "plan_label", "plan_kind", "plan_tier", "test_date",
                   "amount_idr", "amount_code", "upgrade_of_reference", "payment_method", "access_starts_at", "access_ends_at", "access_revoked_at", "rejection_reason",
                   "admin_note"]
        writer.writerow(columns)
        for row in rows:
            view = self._admin_view(row)
            writer.writerow([_csv_cell(view[column]) for column in columns])
        return out.getvalue()

    # ------------------------------------------------------------------------------------ plans and settings

    def settings(self) -> dict:
        with self._connect() as connection:
            return self._settings(connection)

    @staticmethod
    def _settings(connection) -> dict:
        row = connection.execute(
            """select beta_ends_on, qris_image is not null as qris_set, qris_updated_at, overseas_enabled,
                      overseas_details, payment_method, bank_name, bank_account_number, bank_account_holder,
                      bank_note, current_date as today from payment_settings where id"""
        ).fetchone()
        plans = connection.execute(
            """select id as plan_id, kind, tier, label, price_idr, test_date, active, created_at, updated_at
               from payment_plans order by active desc, kind, test_date nulls first, created_at"""
        ).fetchall()
        today = row.pop("today")
        on_sale = any(plan["active"] and (plan["test_date"] is None or plan["test_date"] >= today) for plan in plans)
        return {**row, "plans": plans, "payments_open": method_ready(row) and on_sale}

    def create_plan(self, admin, body: PlanCreate, request_id: str) -> dict:
        with self._connect() as connection:
            plan = connection.execute(
                """insert into payment_plans (kind, tier, label, price_idr, test_date) values (%s, %s, %s, %s, %s)
                   returning id""",
                (body.kind, body.tier, " ".join(body.label.split()), body.price_idr, body.test_date),
            ).fetchone()
            self._audit(connection, admin, "plan_create", request_id, plan_id=plan["id"],
                        details=body.model_dump(mode="json"))
            return self._settings(connection)

    def update_plan(self, admin, plan_id: UUID, body: PlanUpdate, request_id: str) -> dict:
        changes = body.model_dump(exclude_unset=True)
        with self._connect() as connection:
            plan = connection.execute("select * from payment_plans where id = %s for update", (plan_id,)).fetchone()
            if plan is None:
                raise PaymentError("plan_not_found", "No plan with that id.", 404)
            if "test_date" in changes and (plan["kind"] == "until_test") != (changes["test_date"] is not None):
                raise PaymentError("plan_test_date_invalid", "Only an until-the-test plan has a test date.", 422)
            if changes.get("label") is not None:
                changes["label"] = " ".join(changes["label"].split())
            merged = {key: changes.get(key, plan[key]) for key in ("label", "price_idr", "test_date", "active")}
            if any(merged[key] is None for key in ("label", "price_idr", "active")):
                raise PaymentError("plan_field_required", "Label, price and active cannot be empty.", 422)
            connection.execute(
                """update payment_plans set label = %s, price_idr = %s, test_date = %s, active = %s, updated_at = now()
                   where id = %s""",
                (merged["label"], merged["price_idr"], merged["test_date"], merged["active"], plan_id),
            )
            self._audit(connection, admin, "plan_update", request_id, plan_id=plan_id,
                        details={key: str(value) for key, value in changes.items()})
            return self._settings(connection)

    def update_settings(self, admin, body: SettingsUpdate, request_id: str) -> dict:
        changes = {key: getattr(body, key) for key in body.model_fields_set}
        for switch in ("overseas_enabled", "payment_method"):
            if changes.get(switch) is None:
                changes.pop(switch, None)  # A switch always has a value, never empty.
        with self._connect() as connection:
            before = connection.execute(
                """select beta_ends_on, overseas_enabled, overseas_details, payment_method, bank_name,
                          bank_account_number, bank_account_holder, bank_note, qris_image is not null as qris_set
                   from payment_settings where id for update"""
            ).fetchone()
            changes = {key: value for key, value in changes.items() if before[key] != value}
            merged = {**before, **changes}
            if merged["payment_method"] == "bank_transfer" and not method_ready(merged):
                raise PaymentError("bank_details_incomplete",
                                   "Fill in the bank name, account number and account holder to use bank transfer.",
                                   422)
            if changes.get("payment_method") == "qris" and not before["qris_set"]:
                raise PaymentError("qris_missing", "Upload the QRIS image before switching to QRIS.", 422)
            if changes:
                # One statement, so the bank-details check sees the method and the details together.
                # Column names come from the model, not the request.
                connection.execute(
                    psycopg.sql.SQL("update payment_settings set {}, updated_by = %s, updated_at = now() where id")
                    .format(psycopg.sql.SQL(", ").join(
                        psycopg.sql.SQL("{} = %s").format(psycopg.sql.Identifier(column)) for column in changes)),
                    (*changes.values(), admin.learner_id),
                )
                # Who and when are the event's actor and time. Account numbers keep only their last four digits.
                self._audit(connection, admin, "settings_update", request_id,
                            details={key: {"from": _shown(key, before[key]), "to": _shown(key, value)}
                                     for key, value in changes.items()})
                LOGGER.info("payment_settings_updated", extra={
                    "request_id": request_id, "fields": sorted(changes),
                    "payment_method": merged["payment_method"],
                    "bank_account": mask_account(merged["bank_account_number"]),
                })
            return self._settings(connection)

    def set_qris(self, admin, media_type: str, image: bytes, request_id: str) -> dict:
        digest = hashlib.sha256(image).hexdigest()
        with self._connect() as connection:
            connection.execute(
                """update payment_settings set qris_image = %s, qris_media_type = %s, qris_sha256 = %s,
                       qris_updated_at = now(), updated_by = %s, updated_at = now() where id""",
                (image, media_type, digest, admin.learner_id),
            )
            self._audit(connection, admin, "qris_upload", request_id, details={"sha256": digest})
            return self._settings(connection)


def _shown(key: str, value) -> str | None:
    """A settings value as the audit trail keeps it."""
    if value is None:
        return None
    return mask_account(value) if key == "bank_account_number" else str(value)


# ---------------------------------------------------------------------------------------------- routes

router = APIRouter(prefix="/api/v1", tags=["payments"])
IMAGE_HEADERS = {
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
}


def _repository(request: Request) -> ManualPaymentRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(503, detail={"code": "payments_unavailable", "message": "Payments are unavailable."})
    return ManualPaymentRepository(settings.database_url, settings.payment_link_secret, settings.learner_timezone,
                                   receipt_template=settings.renewal_emails_enabled)


def _email_after_commit(request: Request, tasks: BackgroundTasks, decide, kind: EmailKind) -> dict:
    """Run a decision with the email marked pending when email is on, then send it after the response.

    The decision has committed before the email is tried, so a send failure cannot undo it.
    """
    settings = request.app.state.settings
    sender = email_sender_for(settings)
    result = _safe(lambda: decide(sender is not None))
    view = result.get("payment", result)
    if sender is not None and view.get("email_status") == "pending":
        web_url = settings.public_web_url or next(
            (origin.rstrip("/") for origin in settings.cors_origins if origin.startswith("http")), None)
        tasks.add_task(send_payment_email, _repository(request), sender, view["payment_id"], kind, web_url)
    return result


def _safe(call):
    try:
        return call()
    except PaymentError as exc:
        raise HTTPException(exc.status, detail={"code": exc.code, "message": str(exc)}) from exc


def _wait_words(seconds: int) -> str:
    """How long a parent must wait, in words: "about 40 minutes", "about 3 hours"."""
    minutes = max(1, -(-int(seconds) // 60))
    if minutes < 90:
        return "about 1 minute" if minutes == 1 else f"about {minutes} minutes"
    return f"about {round(minutes / 60)} hours"


def _limit(request: Request, policy_key: str, raw: str) -> None:
    settings = request.app.state.settings
    if not settings.rate_limits_enabled:
        return
    policy = POLICIES[policy_key]
    decision = rate_limiter(request).consume(
        policy, opaque_subject(settings.abuse_hash_secret, policy.subject_kind, raw),
        request_id=current_request_id(request), path=request.url.path,
    )
    if not decision.allowed:
        wait = _wait_words(decision.retry_after_seconds)
        raise HTTPException(429, detail={"code": "rate_limit_exceeded", "message": f"Too many tries. Try again in {wait}."},
                            headers={"Retry-After": str(decision.retry_after_seconds)})


def _address(request: Request) -> str:
    settings = request.app.state.settings
    return client_ip(
        request,
        trust_proxy_headers=settings.trust_proxy_headers,
        proxy_secret=settings.proxy_signature_secret,
        trusted_proxy_hops=settings.trusted_proxy_hops,
    )


def _image(data: bytes, media_type: str) -> Response:
    return Response(data, media_type=media_type, headers=IMAGE_HEADERS)


@router.get("/payments/options", operation_id="getPaymentOptions", response_model=PaymentOptions,
            summary="Public: whether payments are open, and the plans to choose from")
def payment_options(request: Request) -> PaymentOptions:
    return _repository(request).options()


@router.get("/payments/qris-image", operation_id="getPaymentQrisImage",
            responses={200: {"content": {media: {} for media in IMAGE_TYPES}}},
            summary="Public: the QRIS code parents pay")
def qris_image(request: Request) -> Response:
    return _image(*_safe(lambda: _repository(request).qris_image()))


def _network(address: str) -> str:
    """The address for IPv4, its /64 for IPv6, where one household can hold many addresses."""
    try:
        parsed = ipaddress.ip_address(address)
    except ValueError:
        return address
    if parsed.version == 6:
        return str(ipaddress.ip_network(f"{parsed}/64", strict=False))
    return str(parsed)


def _optional_learner(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> AuthenticatedLearner | None:
    """The signed-in account when a token is sent; a token that does not verify is refused, not ignored."""
    return current_learner(request, credentials) if credentials is not None else None


def _hold_holder(request: Request, body: AmountRequest, learner: AuthenticatedLearner | None) -> str:
    settings = request.app.state.settings
    secret = settings.abuse_hash_secret
    if learner is not None:
        return opaque_subject(secret, "payment-hold-account", learner.learner_id)
    if body.upgrade_token:  # The private status link proves an earlier payment.
        return opaque_subject(secret, "payment-hold-upgrade", _digest(body.upgrade_token))
    if settings.payment_hold_requires_sign_in:
        raise HTTPException(401, detail={"code": "authentication_required",
                                         "message": "Sign in to see the amount to pay."},
                            headers={"WWW-Authenticate": "Bearer"})
    return opaque_subject(secret, "payment-hold-network", _network(_address(request)))


@router.post("/payments/amount", operation_id="getPaymentAmount", response_model=AmountHold,
             summary="Public, sign-in optional: the unique amount to pay for a plan or an upgrade, held for "
                     "three days; one live hold per plan, at most three per account or network")
def payment_amount(
    body: AmountRequest,
    request: Request,
    learner: Annotated[AuthenticatedLearner | None, Depends(_optional_learner)],
) -> AmountHold:
    _limit(request, "payment_amount_ip", _network(_address(request)))
    holder = _hold_holder(request, body, learner)
    return _safe(lambda: _repository(request).amount_hold(body, holder=holder))


@router.post("/payments", operation_id="submitPayment", response_model=SubmissionResult, status_code=201,
             summary="Public: submit a payment with its screenshot; returns the private status token")
def submit_payment(body: PaymentSubmission, request: Request) -> SubmissionResult:
    _limit(request, "payment_submit_ip", _address(request))
    if body.website:  # The honeypot: answer like a person, keep nothing.
        return SubmissionResult(status_token=secrets.token_urlsafe(32), reference=_reference())
    require_human(request.app.state.settings, body.turnstile_token, _address(request))
    _limit(request, "payment_submit_email", body.child_email)
    image = _safe(lambda: decode_image(body.screenshot))
    result = _safe(lambda: _repository(request).submit(body, image))
    LOGGER.info("payment_submitted", extra={"request_id": current_request_id(request)})
    return result


@router.post("/payments/status", operation_id="getPaymentStatus", response_model=PaymentStatusView,
             summary="Public: the status of a payment, from the token in the parent's private link")
def payment_status(body: StatusLookup, request: Request) -> PaymentStatusView:
    _limit(request, "payment_status_ip", _address(request))
    return _safe(lambda: _repository(request).status(body.token))


@router.post("/payments/upgrade-options", operation_id="getPaymentUpgradeOptions", response_model=UpgradeOptions,
             summary="Public: what an upgrade costs, from the token in the parent's private status link")
def upgrade_options(body: StatusLookup, request: Request) -> UpgradeOptions:
    _limit(request, "payment_status_ip", _address(request))
    return _safe(lambda: _repository(request).upgrade_options(body.token))


@router.post("/payments/upgrade", operation_id="submitPaymentUpgrade", response_model=SubmissionResult,
             status_code=201, summary="Public: pay the difference to upgrade a plan, with the payment screenshot")
def submit_upgrade(body: UpgradeSubmission, request: Request) -> SubmissionResult:
    _limit(request, "payment_submit_ip", _address(request))
    if body.website:  # The honeypot.
        return SubmissionResult(status_token=secrets.token_urlsafe(32), reference=_reference())
    require_human(request.app.state.settings, body.turnstile_token, _address(request))
    image = _safe(lambda: decode_image(body.screenshot))
    result = _safe(lambda: _repository(request).submit_upgrade(body, image))
    LOGGER.info("payment_upgrade_submitted", extra={"request_id": current_request_id(request)})
    return result


@router.post("/payments/status/screenshot", operation_id="reuploadPaymentScreenshot",
             response_model=PaymentStatusView, summary="Public: send a new screenshot after a rejection")
def reupload_screenshot(body: Reupload, request: Request) -> PaymentStatusView:
    _limit(request, "payment_status_ip", _address(request))
    image = _safe(lambda: decode_image(body.screenshot))
    return _safe(lambda: _repository(request).reupload(body.token, body.screenshot.media_type, image))


@router.get("/admin/payments", operation_id="listPayments", response_model=AdminPaymentList,
            summary="Payments, those awaiting approval first, with duplicate and pending flags")
def list_payments(request: Request, administrator: AcademicAdminLearnerDependency,
                  status: Annotated[PaymentStatus | None, Query()] = None) -> AdminPaymentList:
    del administrator
    return _repository(request).list_payments(status)


@router.get("/admin/payments/export", operation_id="exportPayments",
            responses={200: {"content": {"text/csv": {}}}}, summary="All payments as CSV")
def export_payments(request: Request, administrator: AcademicAdminLearnerDependency) -> Response:
    del administrator
    return Response(
        _repository(request).export_csv(), media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="nextscholar-payments-{date.today()}.csv"',
                 "Cache-Control": "private, no-store"},
    )


@router.get("/admin/payments/{payment_id}/screenshot", operation_id="getPaymentScreenshot",
            responses={200: {"content": {media: {} for media in IMAGE_TYPES}}},
            summary="The latest screenshot for a payment (staff only)")
def payment_screenshot(payment_id: UUID, request: Request, administrator: AcademicAdminLearnerDependency) -> Response:
    del administrator
    return _image(*_safe(lambda: _repository(request).screenshot(payment_id)))


@router.post("/admin/payments/{payment_id}/approve", operation_id="approvePayment", response_model=AdminPayment,
             summary="Approve: adds access for the child's email, inviting them if they have no account")
def approve_payment(payment_id: UUID, request: Request, administrator: AcademicAdminLearnerDependency,
                    _rate_limit: AdminWriteRateLimitDependency, tasks: BackgroundTasks) -> AdminPayment:
    return _email_after_commit(request, tasks, lambda notify: _repository(request).approve(
        administrator, payment_id, current_request_id(request), notify=notify), "approved")


@router.post("/admin/payments/{payment_id}/reject", operation_id="rejectPayment", response_model=AdminPayment,
             summary="Reject with a reason the parent sees; they can send a new screenshot")
def reject_payment(payment_id: UUID, body: RejectBody, request: Request, administrator: AcademicAdminLearnerDependency,
                   _rate_limit: AdminWriteRateLimitDependency, tasks: BackgroundTasks) -> AdminPayment:
    return _email_after_commit(request, tasks, lambda notify: _repository(request).reject(
        administrator, payment_id, body.reason, current_request_id(request), notify=notify), "rejected")


@router.post("/admin/payments/{payment_id}/mark-paid", operation_id="markPaymentPaid", response_model=AdminPayment,
             summary="Approve without a screenshot, with a note")
def mark_payment_paid(payment_id: UUID, body: NoteBody, request: Request, administrator: AcademicAdminLearnerDependency,
                      _rate_limit: AdminWriteRateLimitDependency, tasks: BackgroundTasks) -> AdminPayment:
    return _email_after_commit(request, tasks, lambda notify: _repository(request).mark_paid(
        administrator, payment_id, body.note, current_request_id(request), notify=notify), "approved")


@router.post("/admin/payments/{payment_id}/refund", operation_id="refundPayment", response_model=AdminPayment,
             summary="Record a refund: the access from this payment ends now")
def refund_payment(payment_id: UUID, body: OptionalNote, request: Request, administrator: AcademicAdminLearnerDependency,
                   _rate_limit: AdminWriteRateLimitDependency) -> AdminPayment:
    return _safe(lambda: _repository(request).refund(administrator, payment_id, body.note,
                                                     current_request_id(request)))


@router.put("/admin/payments/{payment_id}/child-email", operation_id="correctPaymentChildEmail",
            response_model=AdminPayment, summary="Correct a mistyped child email; access and invitation follow it")
def correct_child_email(payment_id: UUID, body: ChildEmailPair, request: Request,
                        administrator: AcademicAdminLearnerDependency,
                        _rate_limit: AdminWriteRateLimitDependency) -> AdminPayment:
    return _safe(lambda: _repository(request).correct_email(administrator, payment_id, body.child_email,
                                                            current_request_id(request)))


@router.post("/admin/payments/manual", operation_id="recordManualPayment", response_model=ManualPaymentResult,
             status_code=201, summary="Record and approve a payment that arrived without the payment page")
def record_manual_payment(body: ManualPayment, request: Request, administrator: AcademicAdminLearnerDependency,
                          _rate_limit: AdminWriteRateLimitDependency, tasks: BackgroundTasks) -> ManualPaymentResult:
    return _email_after_commit(request, tasks, lambda notify: _repository(request).manual(
        administrator, body, current_request_id(request), notify=notify), "approved")


@router.get("/admin/payment-settings", operation_id="getPaymentSettings", response_model=PaymentSettingsView,
            summary="Plans, the beta end date, the way to pay and its QRIS image or bank details")
def payment_settings(request: Request, administrator: AcademicAdminLearnerDependency) -> PaymentSettingsView:
    del administrator
    return _repository(request).settings()


@router.put("/admin/payment-settings", operation_id="updatePaymentSettings", response_model=PaymentSettingsView,
            summary="Set the beta end date, the way to pay (QRIS or bank transfer), bank details and overseas details")
def update_payment_settings(body: SettingsUpdate, request: Request, administrator: AcademicAdminLearnerDependency,
                            _rate_limit: AdminWriteRateLimitDependency) -> PaymentSettingsView:
    return _safe(lambda: _repository(request).update_settings(administrator, body, current_request_id(request)))


@router.put("/admin/payment-settings/qris-image", operation_id="uploadPaymentQrisImage",
            response_model=PaymentSettingsView, summary="Upload the static QRIS image parents pay")
def upload_qris(body: ImageUpload, request: Request, administrator: AcademicAdminLearnerDependency,
                _rate_limit: AdminWriteRateLimitDependency) -> PaymentSettingsView:
    image = _safe(lambda: decode_image(body))
    return _safe(lambda: _repository(request).set_qris(administrator, body.media_type, image,
                                                       current_request_id(request)))


@router.post("/admin/payment-plans", operation_id="createPaymentPlan", response_model=PaymentSettingsView,
             status_code=201, summary="Add a monthly or until-the-test plan")
def create_plan(body: PlanCreate, request: Request, administrator: AcademicAdminLearnerDependency,
                _rate_limit: AdminWriteRateLimitDependency) -> PaymentSettingsView:
    return _safe(lambda: _repository(request).create_plan(administrator, body, current_request_id(request)))


@router.put("/admin/payment-plans/{plan_id}", operation_id="updatePaymentPlan", response_model=PaymentSettingsView,
            summary="Change a plan's label, price or test date, or deactivate it")
def update_plan(plan_id: UUID, body: PlanUpdate, request: Request, administrator: AcademicAdminLearnerDependency,
                _rate_limit: AdminWriteRateLimitDependency) -> PaymentSettingsView:
    return _safe(lambda: _repository(request).update_plan(administrator, plan_id, body, current_request_id(request)))
