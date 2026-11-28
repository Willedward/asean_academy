"""Fixed synthetic GAT inventory for local test mode only; never academic content."""


def synthetic_source():
    questions, forms = [], []
    for purpose in ("practice", "baseline", "endline"):
        items = []
        for number in range(1, 3):
            key = f"gat-test-{purpose}-{number}"
            questions.append(
                {
                    "stable_key": key,
                    "revision": 1,
                    "role": purpose,
                    "family": f"gat-family-{number}",
                    "prompt": f"Synthetic {purpose} item {number}.",
                    "choices": [{"key": "A", "text": "First"}, {"key": "B", "text": "Second"}],
                    "correct_choice": "B",
                    "explanation": "Private synthetic explanation.",
                    "marks": number,
                    "provenance": {
                        "author": "Test fixture",
                        "rights": "original",
                        "source_reference": "Synthetic tests",
                    },
                }
            )
            items.append({"question_key": key, "question_revision": 1})
        forms.append(
            {
                "stable_key": f"gat-form-{purpose}",
                "revision": 1,
                "purpose": purpose,
                "title": f"Synthetic {purpose}",
                "instructions": "Choose one.",
                "duration_seconds": 600,
                "items": items,
            }
        )
    return {"questions": questions, "forms": forms}
