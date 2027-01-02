"""PostgreSQL storage for a learner's own preferences."""

from __future__ import annotations

from uuid import UUID

from psycopg import sql
from psycopg.rows import dict_row

from .db import connect
from .learner_clock import DEFAULT_LEARNER_TIMEZONE, clock_from_connection, valid_timezone
from .learner_preferences import PREFERENCE_FIELDS, preferences_payload, validate_changes

_COLUMNS = sql.SQL(", ").join(sql.Identifier(name) for name in (*PREFERENCE_FIELDS, "updated_at"))


def read_preferences(connection, learner_id: str) -> dict:
    """Read one learner's preferences on an open dictionary-row connection."""

    row = connection.execute(
        sql.SQL("select {} from learner_preferences where student_id = %s").format(_COLUMNS),
        (UUID(str(learner_id)),),
    ).fetchone()
    return preferences_payload(row)


class PostgresLearnerPreferencesRepository:
    """Every method acts on the authenticated learner's own row only."""

    def __init__(self, database_url: str, default_timezone: str = DEFAULT_LEARNER_TIMEZONE):
        self.database_url = database_url
        self.default_timezone = valid_timezone(default_timezone)

    def _connect(self):
        return connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
            shared=True,
        )

    def get(self, learner_id: str) -> dict:
        with self._connect() as connection:
            return read_preferences(connection, learner_id)

    def update(self, learner_id: str, changes: dict) -> dict:
        """Apply a partial update. Validation uses the server's day for the learner."""

        student_id = UUID(str(learner_id))
        with self._connect() as connection:
            clock = clock_from_connection(connection, learner_id, self.default_timezone)
            cleaned = validate_changes(changes, clock["local_date"])
            fields = [sql.Identifier(name) for name in cleaned]
            row = connection.execute(
                sql.SQL(
                    """
                    insert into learner_preferences (student_id, {fields})
                    values (%s, {values})
                    on conflict (student_id) do update
                    set {assignments}, updated_at = clock_timestamp()
                    returning {columns}
                    """
                ).format(
                    fields=sql.SQL(", ").join(fields),
                    values=sql.SQL(", ").join(sql.Placeholder() for _ in fields),
                    assignments=sql.SQL(", ").join(
                        sql.SQL("{0} = excluded.{0}").format(field) for field in fields
                    ),
                    columns=_COLUMNS,
                ),
                (student_id, *cleaned.values()),
            ).fetchone()
            return preferences_payload(row)
