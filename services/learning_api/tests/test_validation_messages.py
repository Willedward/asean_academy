"""Refusals carry a reason people can act on (glitch check 25 Dec 2026)."""

import pytest
from pydantic import ValidationError

from learning_api.identity_contracts import AcceptInvitationRequest
from learning_api.main import VALIDATION_FALLBACK_MESSAGE, validation_message
from learning_api.parent_accounts import LinkRequest, _digest


def test_own_validator_sentence_wins():
    errors = [
        {"type": "missing", "loc": ("body", "participant"), "msg": "Field required"},
        {"type": "value_error", "loc": ("body", "email"), "msg": "Value error, Enter a valid email address."},
    ]
    assert validation_message(errors) == "Enter a valid email address."


def test_field_errors_name_the_field():
    assert validation_message([{"type": "missing", "loc": ("body", "parent_name")}]) == "Fill in the parent name."
    assert (
        validation_message([{"type": "string_too_long", "loc": ("body", "reason"), "ctx": {"max_length": 5}}])
        == "The reason is too long."
    )
    assert validation_message([{"type": "int_parsing", "loc": ("query", 0)}]) == VALIDATION_FALLBACK_MESSAGE


def test_name_of_only_spaces_is_refused_with_a_reason():
    with pytest.raises(ValidationError) as caught:
        AcceptInvitationRequest(invitation_code="x" * 16, display_name="    ")
    assert validation_message(caught.value.errors()) == "Type your name."
    assert AcceptInvitationRequest(invitation_code="x" * 16, display_name="  Ana  ").display_name == "Ana"


def test_parent_code_forms_all_match_and_short_codes_are_allowed_through():
    stored = _digest("NS-LXHZ-PH2H")
    assert _digest("ns lxhz ph2h") == stored
    assert _digest("LXHZPH2H") == stored
    assert _digest(" NSLXHZ-PH2H ") == stored
    # A short code reaches the lookup, which answers "wrong or has expired".
    assert LinkRequest(code="abc", display_name="Mum").code == "abc"
