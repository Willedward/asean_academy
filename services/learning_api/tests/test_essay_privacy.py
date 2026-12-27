"""Essay redaction before the AI marker, and optional LanguageTool hints. All offline.

Every essay used here is made up (tests/fixtures/essay_privacy_made_up.json).
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest
from test_english_essay_openai_provider import _attempt, _provider, _response

from learning_api.config import Settings
from learning_api.english_essay_fake_worker import (
    FAKE_MODEL,
    FAKE_PROVIDER,
    FakeEssayFeedbackProvider,
)
from learning_api.english_essay_openai_provider import essay_feedback_provider_for
from learning_api.english_essay_provider_feedback import validate_provider_feedback
from learning_api.essay_grammar import GrammarHint, parse_matches
from learning_api.essay_privacy import Finding, redact_essay, restore_feedback

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "evaluate_essay_privacy.py"


def _evaluator():
    spec = importlib.util.spec_from_file_location("evaluate_essay_privacy", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


CHILD_ESSAY = (
    "Nama saya Komang Ayu, teman saya Wulan. Kami sekolah di SD Negeri 3 Sukasari. "
    "Telepon saya 0812-3456-7890. Phones distract pupils in class, so Komang keeps hers off."
)


# -- redaction -------------------------------------------------------------------------


def test_redaction_hides_details_and_restores_exactly():
    result = redact_essay(CHILD_ESSAY, known_names=["Komang Ayu Lestari"])
    for secret in ("Komang", "Wulan", "Sukasari", "0812"):
        assert secret not in result.text
    assert "[NAME_1]" in result.text and "[SCHOOL_1]" in result.text
    # The same text always gets the same tag; a shorter form ("Komang") gets its own.
    assert redact_essay("Wulan pergi. Teman saya Wulan.").text.count("[NAME_1]") == 2
    assert result.restore(result.text) == CHILD_ESSAY
    assert result.counts["PHONE"] == 1


def test_names_that_are_ordinary_words_stay_when_used_as_words():
    text = "Bunga mawar itu indah. Teman saya Bunga suka bintang. Budi pekerti penting."
    result = redact_essay(text)
    assert "Bunga mawar itu indah" in result.text
    assert "Teman saya [NAME_1]" in result.text
    assert "Budi pekerti" in result.text  # not the account name here, so it stays


def test_presidio_findings_are_added_and_its_failure_is_ignored():
    text = "Yesterday Rangga built a raft."
    start = text.index("Rangga")
    with_ner = redact_essay(text, presidio=lambda _: [Finding(start, start + 6, "NAME")])
    assert "Rangga" not in with_ner.text

    def broken(_):
        raise TimeoutError

    assert redact_essay(text, presidio=broken).text == text


def test_made_up_essays_meet_the_catch_rate_floor():
    evaluator = _evaluator()
    standard = evaluator.evaluate()
    strict = evaluator.evaluate(strict=True)
    assert standard["catch_rate"] >= 0.85
    assert strict["catch_rate"] >= 0.97
    # Strict mode hides some places; standard mode should keep ordinary words.
    assert standard["ordinary_words_kept"] == standard["ordinary_words_checked"]
    assert strict["ordinary_words_kept"] / strict["ordinary_words_checked"] >= 0.8


def test_restore_feedback_puts_details_back_and_trims_long_quotes():
    redaction = redact_essay("Teman saya Wulan Sekar Ayuningtyas datang.")
    output = {
        "overall_summary": "You describe [NAME_1] warmly.",
        "strengths": ["Clear picture of [NAME_1]"],
        "priorities": ["a", "b"],
        "criterion_feedback": [
            {
                "what_works": "[ NAME_1 ] is vivid.",
                "next_step": "Say more about [NAME_9].",
                "evidence_spans": [{"quote": "[NAME_1]" * 60, "start": 0, "end": 1}],
            }
        ],
    }
    restore_feedback(output, redaction)
    assert output["overall_summary"] == "You describe Wulan Sekar Ayuningtyas warmly."
    assert output["criterion_feedback"][0]["what_works"].startswith("Wulan Sekar")
    assert output["criterion_feedback"][0]["next_step"] == "Say more about [NAME_9]."
    assert len(output["criterion_feedback"][0]["evidence_spans"][0]["quote"]) == 320


# -- provider wiring -------------------------------------------------------------------


def test_provider_sends_only_the_redacted_essay_and_feedback_validates_on_the_original():
    attempt = {**_attempt(CHILD_ESSAY), "learner_display_name": "Komang Ayu Lestari"}
    captured = {}

    def transport(url, headers, body, timeout):
        payload = json.loads(body)
        captured["payload"] = payload
        essay = json.loads(payload["input"][-1]["content"][-1]["text"].split("\n", 1)[1])
        # The marker quotes the redacted essay, tags and all.
        sent = {
            **attempt,
            "submission_body": essay["student_essay"],
            "provider_name": FAKE_PROVIDER,
            "model_name": FAKE_MODEL,
        }
        return _response(FakeEssayFeedbackProvider().generate(sent).output)

    provider = _provider(transport, redaction_mode="strict")
    result = provider.generate(attempt)
    outbound = json.dumps(captured["payload"])
    for secret in ("Komang", "Wulan", "Sukasari", "0812", "3456"):
        assert secret not in outbound
    assert "Privacy note" in outbound
    # Quotes were restored and re-pointed at the stored essay, so the strict validator passes.
    validate_provider_feedback(
        result.output,
        submission_body=CHILD_ESSAY,
        rubric_key=attempt["rubric_key"],
        rubric_revision=attempt["rubric_revision"],
        rubric_criteria=attempt["rubric_criteria"],
    )
    assert "[NAME_" not in json.dumps(result.output)


def test_provider_is_unchanged_when_everything_is_off():
    attempt = _attempt(CHILD_ESSAY)
    off = _provider(lambda *a: b"").request_payload(_provider(lambda *a: b"").prepare(attempt)[0])
    plain = _provider(lambda *a: b"").request_payload(attempt)
    assert off == plain
    assert "Komang" in json.dumps(off)


def test_grammar_hints_travel_with_the_essay_and_a_down_server_is_ignored():
    attempt = _attempt("Yesterday me and my friend goes to the market.")
    hint = GrammarHint("goes", "Possible agreement error.", "go", "NON3PRS_VERB")
    provider = _provider(lambda *a: b"", grammar_checker=lambda text: [hint])
    sent, _ = provider.prepare(attempt)
    last = provider.request_payload(sent)["input"][-1]["content"][-1]["text"]
    data = json.loads(last.split("\n", 1)[1])
    assert data["checker_hints"] == [
        {"quote": "goes", "message": "Possible agreement error.", "suggestion": "go"}
    ]

    def down(_):
        raise TimeoutError

    sent, _ = _provider(lambda *a: b"", grammar_checker=down).prepare(attempt)
    assert sent["_checker_hints"] == []


def test_languagetool_matches_skip_names_and_tags():
    text = "My friend [NAME_1] and Wayan goes to the market."
    payload = {
        "matches": [
            {"offset": 10, "length": 8, "message": "Spelling", "rule": {"id": "X"}},
            {
                "offset": 23,
                "length": 5,
                "message": "Spelling",
                "rule": {"id": "MORFOLOGIK_RULE_EN_GB"},
            },
            {
                "offset": 29,
                "length": 4,
                "message": "Agreement",
                "rule": {"id": "NON3PRS_VERB"},
                "replacements": [{"value": "go"}],
            },
        ]
    }
    hints = parse_matches(text, payload)
    assert [(h.quote, h.suggestion) for h in hints] == [("goes", "go")]


# -- settings --------------------------------------------------------------------------


def test_everything_is_off_by_default(monkeypatch):
    for name in (
        "ASEAN_ACADEMY_ESSAY_REDACTION_MODE",
        "ASEAN_ACADEMY_ESSAY_PRESIDIO_URL",
        "ASEAN_ACADEMY_ESSAY_LANGUAGETOOL_URL",
    ):
        monkeypatch.delenv(name, raising=False)
    settings = Settings.from_environment()
    assert settings.essay_redaction_mode == "off"
    assert settings.essay_presidio_url is None
    assert settings.essay_languagetool_url is None


@pytest.mark.parametrize(
    ("env", "message"),
    [
        ({"ASEAN_ACADEMY_ESSAY_REDACTION_MODE": "maybe"}, "off, standard or strict"),
        ({"ASEAN_ACADEMY_ESSAY_PRESIDIO_URL": "http://presidio:3000"}, "REDACTION_MODE on"),
        (
            {"ASEAN_ACADEMY_ESSAY_LANGUAGETOOL_URL": "https://api.languagetool.org"},
            "self-hosted",
        ),
        ({"ASEAN_ACADEMY_ESSAY_LANGUAGETOOL_URL": "ftp://x"}, "http(s) URL"),
    ],
)
def test_bad_settings_fail_with_a_readable_error(monkeypatch, env, message):
    for key, value in env.items():
        monkeypatch.setenv(key, value)
    with pytest.raises(RuntimeError, match=message.replace("(", r"\(").replace(")", r"\)")):
        Settings.from_environment()


def test_provider_factory_passes_the_settings(monkeypatch):
    monkeypatch.setenv("ASEAN_ACADEMY_ENGLISH_ESSAY_PROVIDER_NAME", "openai")
    monkeypatch.setenv("ASEAN_ACADEMY_ENGLISH_ESSAY_MODEL_NAME", "gpt-test-primary")
    monkeypatch.setenv("OPENAI_API_KEY", "test-key-not-real")
    monkeypatch.setenv("ASEAN_ACADEMY_ESSAY_REDACTION_MODE", "standard")
    monkeypatch.setenv("ASEAN_ACADEMY_ESSAY_LANGUAGETOOL_URL", "http://languagetool:8010")
    provider = essay_feedback_provider_for(Settings.from_environment())
    assert provider._redaction_mode == "standard"
    assert provider._grammar is not None
    assert provider._presidio is None
