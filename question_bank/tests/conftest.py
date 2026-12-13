import re
from pathlib import Path

import pytest


@pytest.fixture(scope="session")
def repository_root():
    return Path(__file__).resolve().parents[2]


@pytest.fixture(scope="session")
def bank_root(repository_root):
    return (
        repository_root
        / "backend_resources/question_bank/g3_math/secondary_1/n1/v1"
    )


@pytest.fixture(scope="session")
def course_bank_root(repository_root):
    return repository_root / "backend_resources/question_bank/g3_math"


def unpublish(root: Path) -> Path:
    """Put published content in a copied folder back to draft, as it was before review."""
    for path in root.rglob("*.json"):
        text = path.read_text(encoding="utf-8")
        if '"status": "published"' in text:
            text = text.replace('"status": "published"', '"status": "draft"')
            for key in ("reviewed_by", "reviewed_at"):
                text = re.sub(rf'"{key}": "[^"]*"', f'"{key}": null', text)
            path.write_text(text, encoding="utf-8")
    return root
