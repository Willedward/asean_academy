"""Score the essay redaction on the made-up essays in tests/fixtures.

Prints catch rate, misses and false positives. Essays are invented; no real child data.

    uv run python scripts/evaluate_essay_privacy.py            # layer 1 only (in-process)
    uv run python scripts/evaluate_essay_privacy.py --presidio http://localhost:5002
    uv run python scripts/evaluate_essay_privacy.py --strict    # also hide capitalised words
    uv run python scripts/evaluate_essay_privacy.py --show      # print redacted essays
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

from learning_api.essay_privacy import TAG_PATTERN, presidio_client, redact_essay

FIXTURE = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "essay_privacy_made_up.json"
_TOKEN = re.compile(r"[A-Za-z]{2,}|\d+|@[\w.]+")


def load_essays() -> list[dict]:
    return json.loads(FIXTURE.read_text(encoding="utf-8"))["essays"]


def hidden(item: str, original: str, redacted: str) -> bool:
    """``{Dewi} held`` means: Dewi must be a tag where it sits before "held"."""

    if "{" in item:
        before, rest = item.split("{", 1)
        _, after = rest.split("}", 1)
        pattern = re.escape(before) + TAG_PATTERN.pattern + re.escape(after)
        return re.search(pattern, redacted) is not None
    # Every word and number of the item must be gone from the essay (unless it also appears
    # in the essay somewhere else outside the item).
    outside = original.replace(item, " ")
    for token in _TOKEN.findall(item):
        if re.search(rf"(?<!\w){re.escape(token)}(?!\w)", redacted) and not re.search(
            rf"(?<!\w){re.escape(token)}(?!\w)", outside
        ):
            return False
    return True


def kept(item: str, redacted: str) -> bool:
    return item in redacted


def evaluate(
    presidio_url: str | None = None,
    *,
    show: bool = False,
    essay_set: str | None = None,
    strict: bool = False,
) -> dict:
    client = presidio_client(presidio_url) if presidio_url else None
    total = caught = keep_total = keep_ok = 0
    misses: list[str] = []
    false_positives: list[str] = []
    for essay in load_essays():
        if essay_set and essay.get("set") != essay_set:
            continue
        result = redact_essay(
            essay["text"], known_names=[essay["account_name"]], presidio=client, strict=strict
        )
        if show:
            print(f"--- {essay['id']}\n{result.text}\n")
        for item in essay["hide"]:
            total += 1
            if hidden(item, essay["text"], result.text):
                caught += 1
            else:
                misses.append(f"{essay['id']}: {item}")
        for item in essay["keep"]:
            keep_total += 1
            if kept(item, result.text):
                keep_ok += 1
            else:
                false_positives.append(f"{essay['id']}: {item}")
        # Anything hidden that was not on the hide list is an extra false positive.
        hide_text = " ".join(essay["hide"]).replace("{", "").replace("}", "")
        for tag, original in result.originals.items():
            if original not in hide_text and not any(
                original in h or h.replace("{", "").replace("}", "") in original
                for h in essay["hide"]
            ):
                false_positives.append(f"{essay['id']}: hid '{original}' as {tag}")
        assert result.restore(result.text) == essay["text"], essay["id"]
    return {
        "personal_details": total,
        "caught": caught,
        "catch_rate": round(caught / total, 3) if total else 1.0,
        "ordinary_words_checked": keep_total,
        "ordinary_words_kept": keep_ok,
        "misses": misses,
        "false_positives": false_positives,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--presidio", help="Presidio analyzer URL, for example http://localhost:5002"
    )
    parser.add_argument("--set", choices=["tuning", "holdout", "final"], help="score one set only")
    parser.add_argument("--strict", action="store_true", help="also hide capitalised words")
    parser.add_argument("--show", action="store_true", help="print each redacted essay")
    args = parser.parse_args()
    print(
        json.dumps(
            evaluate(args.presidio, show=args.show, essay_set=args.set, strict=args.strict),
            indent=2,
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
