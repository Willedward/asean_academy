"""Give the E0.3 error-diagnosis items titles that say what each case is about.

ex-l1-201..204 were titled "Case one" to "Case four", and ex-l1-206/207 "A new case" and
"Another new case". Only the title changes; the revision goes up by one because the title is
learner-visible. Running the script again changes nothing.
"""

from __future__ import annotations

import json

from lib import ENGLISH, write_json

RETITLES = {
    "ex-l1-201": ("Case one", "Wrong preposition after “depend”"),
    "ex-l1-202": ("Case two", "Not reaching the last reading questions"),
    "ex-l1-203": ("Case three", "Missing the word “not” in a question"),
    "ex-l1-204": ("Case four", "Choosing an answer from one sentence only"),
    "ex-l1-206": ("A new case", "Reading only the words next to a cloze gap"),
    "ex-l1-207": ("Another new case", "Copying the wrong letter onto the answer sheet"),
}


def retitle() -> list[str]:
    changed = []
    for key, (old, new) in RETITLES.items():
        path = ENGLISH / "questions" / f"{key}.json"
        question = json.loads(path.read_text())
        if question["title"] == new:
            continue
        if question["title"] != old:
            raise ValueError(f"{key} is titled {question['title']!r}, expected {old!r}")
        question["title"] = new
        question["revision"] += 1
        write_json(path, question)
        changed.append(f"{key} r{question['revision']}: {old} -> {new}")
    return changed


if __name__ == "__main__":
    print("\n".join(retitle()) or "Nothing to retitle.")
