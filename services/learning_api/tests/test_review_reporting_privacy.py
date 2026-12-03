"""Adversarial review-cache and spreadsheet-export boundaries, using synthetic content."""

import csv
import io
import json

import pytest
from test_admin import application, request
from test_ai_cost_report import report, row

from learning_api.ai_cost_report import facts_csv
from learning_api.content_review import catalogue_review_items
from learning_api.course_catalogue import CourseCatalogue
from learning_api.routers import content_review as routes

KINDS = ("english_assessment_form", "english_essay_prompt", "english_essay_rubric")


@pytest.fixture(scope="module")
def items():
    from learning_api.config import DEFAULT_REPOSITORY_ROOT

    catalogue = CourseCatalogue(DEFAULT_REPOSITORY_ROOT, allow_drafts=True)
    selected = {
        kind: next(i for i in catalogue_review_items(catalogue) if i.kind == kind) for kind in KINDS
    }
    return catalogue, selected


@pytest.mark.parametrize("kind", KINDS)
def test_direct_review_api_is_noncacheable_for_staff_and_denied_callers(items, kind):
    catalogue, selected = items
    app, _ = application()
    app.state.course_catalogue = catalogue
    path = f"/api/v1/admin/content/{kind}/{selected[kind].stable_key}/review-preview"
    for token, code in ((None, 401), ("student-token", 403), ("admin-token", 200)):
        response = request(app, "GET", path, token)
        assert response.status_code == code
        assert response.headers.get("cache-control") == "private, no-store"
    missing = request(
        app, "GET", path.replace(selected[kind].stable_key, "missing-content"), "admin-token"
    )
    assert missing.status_code == 404
    assert missing.headers.get("cache-control") == "private, no-store"


def test_review_server_errors_are_noncacheable_and_do_not_echo_private_details(items, monkeypatch):
    catalogue, selected = items
    app, _ = application()
    app.state.course_catalogue = catalogue

    def fail(*args):
        raise RuntimeError("PRIVATE reviewer source and provider credentials")

    monkeypatch.setattr(routes, "reviewer_preview", fail)
    item = selected["english_essay_prompt"]
    result = request(
        app,
        "GET",
        f"/api/v1/admin/content/{item.kind}/{item.stable_key}/review-preview",
        "admin-token",
    )
    assert result.status_code == 500
    assert result.headers.get("cache-control") == "private, no-store"
    assert "PRIVATE" not in result.text


@pytest.mark.parametrize("field", ["provider_name", "model_name", "policy_version"])
@pytest.mark.parametrize(
    "payload",
    [
        "=1+1",
        "+1",
        "-1",
        "@SUM(1)",
        "\tplain",
        "\rplain",
        "\nplain",
        "\x00=1",
        "＝1+1",
        "＋1",
        "－1",
        "＠SUM(1)",
    ],
)
def test_spreadsheet_danger_prefixes_are_text_in_each_untrusted_metadata_column(field, payload):
    source = report([row(**{field: payload})])
    before = json.dumps(source, sort_keys=True)
    encoded = facts_csv(source)
    parsed = list(csv.DictReader(io.StringIO(encoded)))
    assert len(parsed) == 1 and None not in parsed[0]
    assert parsed[0][field] == "'" + payload
    assert encoded.startswith('"fact_id"')
    assert parsed[0]["execution_cost_micros_sgd"] == "101"
    assert (
        json.dumps(source, sort_keys=True) == before
    )  # Canonical JSON and its digest are unchanged.


@pytest.mark.parametrize(
    "payload", ['=1+1";,=1+1', 'safe,"=1+1"\r\n=2+2', ' \t=HYPERLINK("https://invalid","x")']
)
def test_export_delimiters_quotes_and_multiline_metadata_cannot_create_another_cell(payload):
    output = facts_csv(report([row(model_name=payload)]))
    records = list(csv.reader(io.StringIO(output)))
    assert len(records) == 2 and len(records[0]) == len(records[1])
    values = dict(zip(*records, strict=True))
    expected = "'" + payload if payload.lstrip().startswith(("=", "+", "-", "@")) else payload
    assert values["model_name"] == expected
