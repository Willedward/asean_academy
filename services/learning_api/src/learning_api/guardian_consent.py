"""Parent consent switches, read where a feature decides whether it may run."""

from __future__ import annotations

from .db import connect


def parent_turned_off(database_url: str, student_id: str, key: str) -> bool:
    """True only when a linked parent's latest choice for this switch is off. Without a linked parent the
    agreement made outside the app applies, so nothing is turned off here."""
    with connect(database_url, connect_timeout=10, prepare_threshold=None) as connection:
        row = connection.execute(
            """select exists (select 1 from guardian_links where student_id = %(s)s and unlinked_at is null)
                      and coalesce((select granted from guardian_consent_events
                                    where student_id = %(s)s and consent_key = %(k)s order by id desc limit 1), false)
                      = false""",
            {"s": student_id, "k": key},
        ).fetchone()
    return bool(row[0])
