"""A student joins only after a parent agreed, and deletion removes what the invitation kept."""

from __future__ import annotations

import os
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import psycopg
import pytest
from pydantic import ValidationError

from learning_api.account_deletion_repository import PostgresAccountDeletionRepository
from learning_api.admin_contracts import PRIVACY_NOTICE_VERSION, CreateInvitationRequest
from learning_api.admin_repository import (
    BetaOperationsError,
    PostgresBetaOperationsRepository,
    check_staff_invitation,
)
from learning_api.identity import AuthenticatedLearner
from learning_api.identity_repository import IdentityError, PostgresIdentityRepository

TODAY = datetime.now(UTC).date()


def born(years: int, months: int = 1) -> str:
    """A birth month the given age plus some months ago."""
    total = TODAY.year * 12 + TODAY.month - 1 - years * 12 - months
    return f"{total // 12}-{total % 12 + 1:02d}"


def student(email="s@example.test", birth_month=None, agreed_on=TODAY, **extra):
    return CreateInvitationRequest(
        email=email, participant="student",
        parent_agreement={"birth_month": birth_month or born(13), "agreed_on": agreed_on}, **extra,
    )


def test_invitation_rules():
    assert student(birth_month=born(12)).parent_agreement
    refused = [
        lambda: student(birth_month=born(12, 0)),  # Turns 12 at some point this month.
        lambda: student(birth_month=born(9)),
        lambda: student(agreed_on=TODAY + timedelta(days=2)),
        lambda: student(max_uses=2),
        lambda: CreateInvitationRequest(email="s@example.test", participant="student"),
        lambda: CreateInvitationRequest(email="s@example.test"),
        lambda: CreateInvitationRequest(
            email="a@example.test", participant="adult",
            parent_agreement={"birth_month": born(13), "agreed_on": TODAY},
        ),
    ]
    for build in refused:
        with pytest.raises(ValidationError):
            build()


def test_staff_invitations_refuse_impossible_ages_and_emails():
    check_staff_invitation(student(birth_month=born(17, 11)))
    check_staff_invitation(student(email=("a" * 64) + "@" + ("b" * 184) + ".test"))  # 254 characters.
    for body, code in (
        (student(birth_month=born(18)), "invitation_student_too_old"),
        (student(birth_month="2001-05"), "invitation_student_too_old"),
        (student(email=("a" * 65) + "@example.test"), "invitation_email_too_long"),
        (student(email=("a" * 64) + "@" + ("b" * 185) + ".test"), "invitation_email_too_long"),
    ):
        with pytest.raises(BetaOperationsError) as refused:
            check_staff_invitation(body)
        assert refused.value.code == code and refused.value.status == 422


@pytest.mark.postgres
def test_agreement_is_required_to_join_and_removed_with_the_account():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a migrated and imported disposable database")
    admin_id, learner_id = uuid4(), uuid4()
    email = f"parent-agreement-{learner_id}@example.test"
    administrator = AuthenticatedLearner(str(admin_id), "academic_admin", f"{admin_id}@example.test")
    learner = AuthenticatedLearner(str(learner_id), "student", email)
    with psycopg.connect(url) as connection:
        for user, address in ((admin_id, administrator.email), (learner_id, email)):
            connection.execute("insert into auth.users(id, email) values (%s, %s)", (user, address))
        connection.execute(
            "insert into profiles(id, email, role) values (%s, %s, 'academic_admin')",
            (admin_id, administrator.email),
        )
    operations, identity = PostgresBetaOperationsRepository(url), PostgresIdentityRepository(url)
    created = operations.create_invitation(administrator, student(email=email), "agreement-create")
    assert created["participant"] == "student" and created["parent_agreed_on"] == TODAY
    assert created["parent_notice_version"] == PRIVACY_NOTICE_VERSION
    assert "birth_month" not in created

    # An invitation without an agreement, such as one made before this rule, cannot be used.
    with psycopg.connect(url) as connection:
        connection.execute(
            """update beta_invitations set birth_month = null, parent_agreed_on = null,
               parent_notice_version = null where id = %s""",
            (created["invitation_id"],),
        )
    with pytest.raises(IdentityError) as refused:
        identity.accept_invitation(learner, created["invitation_code"], "Student", "agreement-refused")
    assert refused.value.code == "parent_agreement_required"

    # One active invitation per email: staff revoke the old code before making a new one.
    with pytest.raises(BetaOperationsError) as duplicate:
        operations.create_invitation(administrator, student(email=email.upper()), "agreement-duplicate")
    assert duplicate.value.code == "invitation_already_active"
    operations.revoke_invitation(administrator, created["invitation_id"], "agreement-revoke")
    valid = operations.create_invitation(administrator, student(email=email), "agreement-create-2")
    assert identity.accept_invitation(learner, valid["invitation_code"], "Student", "agreement-join")["accepted"]

    # Joined already, with the same course: a new invitation would add nothing.
    with pytest.raises(BetaOperationsError) as joined:
        operations.create_invitation(administrator, student(email=email), "agreement-joined")
    assert joined.value.code == "invitation_already_joined"

    deletions = PostgresAccountDeletionRepository(url, "synthetic-deletion-secret-for-tests-only")
    preview = deletions.preview(learner_id)
    deletions.execute(
        administrator, UUID(str(learner_id)), preview_token=preview["preview_token"],
        confirmation_email=email, reason="Synthetic deletion request", request_id="agreement-delete",
    )
    with psycopg.connect(url) as connection:
        rows = connection.execute(
            "select email, birth_month, parent_agreed_on, revoked_at is not null from beta_invitations where id = any(%s)",
            ([created["invitation_id"], valid["invitation_id"]],),
        ).fetchall()
    assert len(rows) == 2
    assert all(row[0].startswith("deleted-") and row[1:] == (None, None, True) for row in rows)
