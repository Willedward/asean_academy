"""Fill in the parent email templates made with React Email (packages/emails).

The templates are exported to ``email_templates/<name>.html`` and ``.txt`` with ``{{field}}`` markers. This module
only replaces the markers: HTML values are escaped, and a missing or unknown field is an error, so a half-filled
email is never sent. Each email is Bahasa Indonesia first, then English.
"""

from __future__ import annotations

import html
import re
from datetime import datetime, timedelta
from functools import cache
from pathlib import Path
from zoneinfo import ZoneInfo

TEMPLATES = Path(__file__).with_name("email_templates")
FIELD = re.compile(r"\{\{(\w+)\}\}")
MONTHS_ID = (
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
)
MONTHS_EN = (
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
)


class TemplateError(RuntimeError):
    """A template is missing or a field was not given. Safe to log: it names the template, never the values."""


@cache
def _template(name: str, extension: str) -> str:
    path = TEMPLATES / f"{name}.{extension}"
    if not path.is_file():
        raise TemplateError(f"email_template_missing:{name}.{extension}")
    return path.read_text(encoding="utf-8")


def fields_of(name: str) -> set[str]:
    return set(FIELD.findall(_template(name, "html"))) | set(FIELD.findall(_template(name, "txt")))


def _fill(template: str, values: dict[str, str], *, escape: bool, name: str) -> str:
    def replace(match: re.Match[str]) -> str:
        key = match.group(1)
        if key not in values:
            raise TemplateError(f"email_field_missing:{name}:{key}")
        value = str(values[key])
        return html.escape(value, quote=True) if escape else value

    return FIELD.sub(replace, template)


def render(name: str, values: dict[str, str]) -> tuple[str, str]:
    """(plain text, html) for a template, with every field filled in."""
    unknown = set(values) - fields_of(name)
    if unknown:
        raise TemplateError(f"email_field_unknown:{name}:{','.join(sorted(unknown))}")
    text = _fill(_template(name, "txt"), values, escape=False, name=name)
    page = _fill(_template(name, "html"), values, escape=True, name=name)
    return text, page


def day_names(moment: datetime, timezone: str) -> tuple[str, str]:
    """("15 Februari 2027", "15 February 2027") for the local day of ``moment``."""
    local = moment.astimezone(ZoneInfo(timezone))
    return (f"{local.day} {MONTHS_ID[local.month - 1]} {local.year}",
            f"{local.day} {MONTHS_EN[local.month - 1]} {local.year}")


def last_day_names(ends_at: datetime, timezone: str) -> tuple[str, str]:
    """The last day with access in both languages. Access ends at the start of ``ends_at``."""
    return day_names(ends_at - timedelta(microseconds=1), timezone)


def rupiah(amount: int) -> str:
    """Rp 299.047 (Indonesian thousands separator)."""
    return "Rp " + f"{amount:,}".replace(",", ".")
