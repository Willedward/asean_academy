"""Check the multi-part maths pilot and write its review page.

Run from the question_bank folder:

    uv run python scripts/check_multipart_pilot.py

The pilot lives outside the loaded bank, in
backend_resources/question_bank_pilots/g3_math_multipart_2026_12/. For every pilot file this
script:

- validates it with ``question_bank.models.Question``. Mixed questions use pilot keys
  (``mx1-l3-001``) and pilot bank keys (``g3-sec1-mixed-pilot``) that the bank patterns do not
  allow yet, so they are validated with a stand-in key built from their topic code;
- checks the pilot rules: part and mark counts, no calculator, draft status, Claude
  authorship, no review fields, no assets, no em dashes, no answer codes, outcome codes that
  exist for the question's topics and school level, and for converted questions a revision one
  above the bank file it replaces;
- runs every single-question content lint check (including the calculator rule);
- marks each canonical and accepted answer with ``check_answer`` and expects it to be correct,
  and marks one plausible wrong answer per part (from pilot_meta.json) and expects it to be
  wrong.

It then writes review.html next to the pilot files. Output is one line per problem plus a
one-line summary; the exit code is 1 when anything fails.
"""

from __future__ import annotations

import html
import json
import re
import sys
from collections import Counter
from pathlib import Path

from question_bank.checking import check_answer
from question_bank.content_lint import lint_question
from question_bank.models import AlgebraicResponse, NumericResponse, Question

REPO = Path(__file__).resolve().parents[2]
PILOT = REPO / "backend_resources/question_bank_pilots/g3_math_multipart_2026_12"
BANK = REPO / "backend_resources/question_bank/g3_math"
CATALOGUE = REPO / "backend_resources/syllabi/g3_math/v1/catalogue.json"

MIXED_KEY = re.compile(r"^mx([12])-l([1-5])-([0-9]{3})$")
CODE_ANSWER = re.compile(r"\benter\s+[0-9]+\s+(?:if|for)\b|\bcode\b", re.IGNORECASE)
KATEX = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9"


def load_catalogue() -> dict[str, dict[str, set[str]]]:
    """topic code -> school level -> outcome codes."""
    topics: dict[str, dict[str, set[str]]] = {}
    for topic in json.loads(CATALOGUE.read_text())["topics"]:
        levels = topics.setdefault(topic["code"], {})
        for outcome in topic["outcomes"]:
            levels.setdefault(outcome["school_level"], set()).add(outcome["code"])
    return topics


def bank_index() -> dict[str, Path]:
    return {
        json.loads(path.read_text())["stable_key"]: path
        for path in BANK.glob("*/*/v1/questions/*.json")
    }


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from strings(item)


def latex_to_typed(latex: str) -> str:
    """Turn a prime-factorisation LaTeX answer into what a learner types."""
    typed = latex.replace("\\times", "*").replace("{", "").replace("}", "")
    return re.sub(r"\s+", "", typed)


def learner_answers(response) -> list[str]:
    if isinstance(response, NumericResponse):
        return [response.canonical_answer, *response.accepted_answers]
    if response.comparison_mode == "prime_factorisation":
        return [latex_to_typed(response.canonical_latex)]
    if response.comparison_mode == "ordered_numeric_list":
        return [response.canonical_expression.strip("[]").replace(",", ", ")]
    return [response.canonical_expression, *response.accepted_equivalents]


def validate(document: dict, folder: str) -> Question:
    if folder == "converted":
        return Question.model_validate(document)
    match = MIXED_KEY.match(document["stable_key"])
    if match is None:
        raise ValueError(f"mixed key must look like mx1-l3-001, found {document['stable_key']}")
    sec, level, number = match.groups()
    topic = document["topic_code"].lower()
    stand_in = dict(document)
    stand_in["stable_key"] = f"{topic}-l{level}-9{sec}{number[1:]}"
    stand_in["bank_key"] = f"g3-sec{sec}-{topic}-v1"
    question = Question.model_validate(stand_in)
    if document["bank_key"] != f"g3-sec{sec}-mixed-pilot":
        raise ValueError(f"bank_key must be g3-sec{sec}-mixed-pilot")
    if document["school_level"] != f"secondary_{sec}":
        raise ValueError("school_level does not match the key")
    return question


def pilot_rules(document, question, folder, meta, catalogue, bank) -> list[str]:
    problems = []
    key = document["stable_key"]
    parts = question.parts
    low, high = (3, 4) if folder == "mixed" else (2, 3)
    if not low <= len(parts) <= high:
        problems.append(f"{len(parts)} parts (expected {low} to {high})")
    if not 4 <= question.total_marks <= 8:
        problems.append(f"{question.total_marks} marks (expected 4 to 8)")
    if question.calculator_allowed:
        problems.append("calculator_allowed must be false")
    if question.status != "draft":
        problems.append("status must be draft")
    provenance = question.provenance
    if provenance.authored_by != "Claude" or provenance.reviewed_by or provenance.review_notes:
        problems.append("provenance must be authored_by Claude with no review fields")
    if question.assets:
        problems.append("pilot questions must not use assets")
    if question.difficulty not in (2, 3, 4) and folder == "mixed":
        problems.append("mixed difficulty should be 2 to 4")
    texts = list(strings(document))
    if any("—" in text for text in texts):
        problems.append("contains an em dash")
    for part in parts:
        prompt = " ".join(getattr(block, "text", "") for block in part.prompt)
        if CODE_ANSWER.search(prompt):
            problems.append(f"part {part.label} asks for an answer code")
        response = part.response
        if (
            isinstance(response, AlgebraicResponse)
            and response.comparison_mode != "exact_surd"
            and "sqrt" in response.canonical_expression
        ):
            problems.append(f"part {part.label} puts sqrt in an algebraic answer")
        if "\\sqrt" in response.canonical_latex or "\\pi" in response.canonical_latex:
            if not isinstance(response, AlgebraicResponse) and "%" not in response.canonical_latex:
                problems.append(f"part {part.label} has a surd or pi answer without exact_surd")
    level = question.school_level
    if folder == "mixed":
        topics = meta["topics"].get(key)
        if not topics or topics[0] != question.topic_code or len(topics) < 2:
            problems.append("pilot_meta topics must start with topic_code and list 2 or 3 topics")
            topics = [question.topic_code]
        if not question.title.startswith("Mixed: "):
            problems.append("title must start with 'Mixed: '")
        allowed_levels = ["secondary_1"] if level == "secondary_1" else ["secondary_1", "secondary_2"]
    else:
        topics = [question.topic_code]
        allowed_levels = ["secondary_1", "secondary_2"]
        old_path = bank.get(key)
        if old_path is None:
            problems.append("no bank question with this key")
        else:
            old = json.loads(old_path.read_text())
            if document["revision"] != old["revision"] + 1:
                problems.append(f"revision should be {old['revision'] + 1}")
            for field in ("bank_key", "topic_code", "school_level", "difficulty"):
                if document[field] != old[field]:
                    problems.append(f"{field} differs from the bank question")
    allowed = {
        code
        for topic in topics
        for school_level in allowed_levels
        for code in catalogue.get(topic, {}).get(school_level, set())
    }
    main = {
        code
        for school_level in allowed_levels
        for code in catalogue.get(question.topic_code, {}).get(school_level, set())
    }
    for part in parts:
        if part.primary_outcome not in main:
            problems.append(f"part {part.label} primary outcome {part.primary_outcome} is not a {question.topic_code} outcome")
        unknown = [code for code in part.secondary_outcomes if code not in allowed]
        if unknown:
            problems.append(f"part {part.label} secondary outcomes {unknown} not in its topics")
    return problems


def answer_checks(question: Question, wrong: dict[str, str]) -> list[str]:
    problems = []
    for part in question.parts:
        for answer in learner_answers(part.response):
            result = check_answer(part.response, answer)
            if not result["correct"]:
                problems.append(f"part {part.label}: {answer!r} marked wrong ({result['error']})")
        bad = wrong.get(part.label)
        if bad is None:
            problems.append(f"part {part.label}: no wrong answer in pilot_meta.json")
        elif check_answer(part.response, bad)["correct"]:
            problems.append(f"part {part.label}: wrong answer {bad!r} marked correct")
    return problems


# ------------------------------------------------------------------------------ review page


def render_blocks(blocks) -> str:
    out = []
    for block in blocks:
        kind = block["type"]
        if kind == "text":
            out.append(html.escape(block["text"]))
        elif kind == "inline_math":
            out.append(f'<span class="tex" data-tex="{html.escape(block["latex"])}"></span>')
        elif kind == "display_math":
            out.append(f'<div class="tex display" data-tex="{html.escape(block["latex"])}"></div>')
        else:
            out.append(f'<span class="figure">[figure: {html.escape(block["asset_key"])}]</span>')
    return "".join(out)


def render_question(document: dict, heading: str) -> str:
    rows = [f'<div class="q"><div class="qhead">{html.escape(heading)}</div>']
    rows.append(
        f'<div class="meta">{html.escape(document["title"])} &middot; r{document["revision"]}'
        f' &middot; level {document["difficulty"]} &middot; {document["total_marks"]} marks</div>'
    )
    if document["stem"]:
        rows.append(f'<p class="stem">{render_blocks(document["stem"])}</p>')
    for part in document["parts"]:
        label = part.get("label") or str(part["position"])
        response = part["response"]
        mode = response["comparison_mode"]
        rows.append('<div class="part">')
        rows.append(
            f'<p><b>({html.escape(label)})</b> {render_blocks(part["prompt"])} '
            f'<span class="marks">[{part["marks"]}]</span></p>'
        )
        outcomes = part["primary_outcome"]
        if part["secondary_outcomes"]:
            outcomes += " + " + ", ".join(part["secondary_outcomes"])
        rows.append(
            f'<p class="answer">Answer: <span class="tex" data-tex="{html.escape(response["canonical_latex"])}"></span>'
            f' <span class="small">({html.escape(mode)}; outcomes {html.escape(outcomes)})</span></p>'
        )
        rows.append("<details><summary>Hints and solution</summary><ol class=\"hints\">")
        for hint in part["hints"]:
            rows.append(f"<li>{render_blocks(hint['content'])}</li>")
        rows.append('</ol><ol class="solution">')
        for step in part["solution"]:
            mark = f' <span class="marks">{step["mark_type"]}{step["mark_value"]}</span>' if step["mark_type"] else ""
            rows.append(f"<li>{render_blocks(step['content'])}{mark}</li>")
        rows.append("</ol></details></div>")
    rows.append("</div>")
    return "\n".join(rows)


def write_review(entries, meta, bank) -> None:
    topic_counts: Counter = Counter()
    difficulty_counts: Counter = Counter()
    for folder, document in entries:
        group = "Mixed" if folder == "mixed" else "Converted"
        topics = meta["topics"].get(document["stable_key"], [document["topic_code"]])
        topic_counts[(group, " + ".join(topics))] += 1
        difficulty_counts[(group, document["difficulty"])] += 1
    summary = []
    for group in ("Mixed", "Converted"):
        topics = ", ".join(
            f"{name} ({count})" for (g, name), count in sorted(topic_counts.items()) if g == group
        )
        levels = ", ".join(
            f"level {level}: {count}"
            for (g, level), count in sorted(difficulty_counts.items())
            if g == group
        )
        total = sum(count for (g, _), count in difficulty_counts.items() if g == group)
        summary.append(
            f"<p><b>{group}: {total} questions.</b> {html.escape(levels)}.<br>"
            f'<span class="small">{html.escape(topics)}</span></p>'
        )
    cards = []
    for folder, document in entries:
        key = document["stable_key"]
        if folder == "mixed":
            topics = " + ".join(meta["topics"].get(key, []))
            school = "Sec " + document["school_level"][-1]
            cards.append(
                f'<section class="card"><h2>{html.escape(key)} <span class="small">{school} &middot; {html.escape(topics)}</span></h2>'
                f"{render_question(document, 'New question')}</section>"
            )
        else:
            old = json.loads(bank[key].read_text())
            cards.append(
                f'<section class="card"><h2>{html.escape(key)} <span class="small">converted &middot; {document["topic_code"]}</span></h2>'
                f'<div class="pair">{render_question(old, "Old (bank)")}{render_question(document, "New (multi-part)")}</div></section>'
            )
    page = PAGE.format(katex=KATEX, summary="\n".join(summary), cards="\n".join(cards))
    (PILOT / "review.html").write_text(page)


PAGE = """<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Multi-part Maths Pilot</title>
<link rel="stylesheet" href="{katex}/katex.min.css">
<script defer src="{katex}/katex.min.js"></script>
<style>
:root {{ --bg:#fafaf7; --card:#fff; --text:#1d1d1b; --muted:#6b6b66; --line:#e2e1da; --accent:#2f6f5e; --soft:#eef4f1; }}
@media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) {{ --bg:#161716; --card:#202220; --text:#ecece6; --muted:#a3a39b; --line:#353733; --accent:#7cc4ad; --soft:#25302c; }} }}
:root[data-theme="dark"] {{ --bg:#161716; --card:#202220; --text:#ecece6; --muted:#a3a39b; --line:#353733; --accent:#7cc4ad; --soft:#25302c; }}
* {{ box-sizing:border-box; }}
body {{ margin:0; background:var(--bg); color:var(--text); font:16px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; }}
main {{ max-width:1180px; margin:0 auto; padding:24px 16px 64px; }}
h1 {{ font-size:1.5rem; margin:0 0 8px; }}
h2 {{ font-size:1.05rem; margin:0 0 12px; color:var(--accent); }}
.small {{ font-size:.85rem; color:var(--muted); font-weight:normal; }}
.card {{ background:var(--card); border:1px solid var(--line); border-radius:10px; padding:16px; margin:16px 0; }}
.pair {{ display:grid; grid-template-columns:1fr 1fr; gap:16px; }}
@media (max-width:760px) {{ .pair {{ grid-template-columns:1fr; }} }}
.q {{ min-width:0; }}
.pair .q:first-child {{ opacity:.85; border-right:1px dashed var(--line); padding-right:16px; }}
@media (max-width:760px) {{ .pair .q:first-child {{ border-right:0; padding-right:0; border-bottom:1px dashed var(--line); padding-bottom:12px; }} }}
.qhead {{ font-weight:600; font-size:.8rem; text-transform:uppercase; letter-spacing:.04em; color:var(--muted); }}
.meta {{ font-size:.9rem; color:var(--muted); margin-bottom:8px; }}
.part {{ border-top:1px solid var(--line); padding-top:8px; margin-top:8px; }}
.answer {{ background:var(--soft); border-radius:6px; padding:4px 8px; }}
.marks {{ color:var(--muted); font-size:.85rem; white-space:nowrap; }}
details summary {{ cursor:pointer; color:var(--accent); font-size:.9rem; }}
ol {{ padding-left:22px; }}
ol.hints li {{ color:var(--muted); }}
.tex.display {{ overflow-x:auto; overflow-y:hidden; }}
.katex {{ font-size:1.05em; }}
</style>
</head>
<body>
<main>
<h1>Multi-part maths pilot (December 2026)</h1>
<p class="small">Draft questions for review. Not loaded by the app. Converted questions show the bank version on the left and the new version on the right.</p>
{summary}
{cards}
</main>
<script>
document.addEventListener("DOMContentLoaded", function () {{
  document.querySelectorAll(".tex").forEach(function (el) {{
    try {{ katex.render(el.dataset.tex, el, {{ displayMode: el.classList.contains("display"), throwOnError: false }}); }}
    catch (e) {{ el.textContent = el.dataset.tex; }}
  }});
}});
</script>
</body>
</html>
"""


def main() -> int:
    meta = json.loads((PILOT / "pilot_meta.json").read_text())
    catalogue = load_catalogue()
    bank = bank_index()
    entries = []
    failures = 0
    files = sorted((PILOT / "mixed").glob("*.json")) + sorted((PILOT / "converted").glob("*.json"))
    for path in files:
        folder = path.parent.name
        document = json.loads(path.read_text())
        key = document.get("stable_key", path.stem)
        try:
            question = validate(document, folder)
        except ValueError as error:
            print(f"FAIL {folder}/{key}: {str(error).splitlines()[0]}")
            failures += 1
            continue
        problems = pilot_rules(document, question, folder, meta, catalogue, bank)
        problems += [f"lint {f.code} {f.location}: {f.message}" for f in lint_question(question)]
        problems += answer_checks(question, meta["wrong_answers"].get(key, {}))
        for problem in problems:
            print(f"FAIL {folder}/{key}: {problem}")
        failures += bool(problems)
        entries.append((folder, document))
    write_review(entries, meta, bank)
    mixed = sum(folder == "mixed" for folder, _ in entries)
    print(
        f"{len(files)} pilot files ({mixed} mixed, {len(entries) - mixed} converted): "
        f"{failures} with problems. Review page: {(PILOT / 'review.html').relative_to(REPO)}"
    )
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
