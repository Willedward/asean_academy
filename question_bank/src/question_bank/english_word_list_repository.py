"""PostgreSQL import for the validated English daily word lists."""

from __future__ import annotations

import json
from pathlib import Path

from .english_word_list import EnglishWordList, validate_word_lists


def daily_order(word_list: EnglishWordList) -> list[str]:
    """Word ids in the order new words are given: themes in list order, each theme's sequence in order."""
    return [word_id for theme in word_list.themes for word_id in theme.sequence]


class WordListImporter:
    """Upsert every word of one or more validation-clean lists. Unchanged rows are not rewritten."""

    def __init__(self, connection):
        self.connection = connection

    def import_list(self, word_list: EnglishWordList) -> dict:
        entries = {entry.id: entry for entry in word_list.entries}
        rows = [
            (
                word_list.list_key,
                word_id,
                word_list.revision,
                entries[word_id].theme,
                position,
                entries[word_id].tier,
                entries[word_id].word,
                json.dumps(entries[word_id].model_dump(mode="json"), sort_keys=True),
            )
            for position, word_id in enumerate(daily_order(word_list))
        ]
        with self.connection.transaction():
            with self.connection.cursor() as cursor:
                cursor.executemany(
                    """
                    insert into english_word_list_entries
                        (list_key, word_id, list_revision, theme_key, position, tier, word, payload)
                    values (%s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                    on conflict (list_key, word_id) do update set
                        list_revision = excluded.list_revision, theme_key = excluded.theme_key,
                        position = excluded.position, tier = excluded.tier, word = excluded.word,
                        payload = excluded.payload, imported_at = now()
                    where (english_word_list_entries.list_revision, english_word_list_entries.theme_key,
                           english_word_list_entries.position, english_word_list_entries.tier,
                           english_word_list_entries.word, english_word_list_entries.payload)
                          is distinct from (excluded.list_revision, excluded.theme_key, excluded.position,
                                            excluded.tier, excluded.word, excluded.payload)
                    """,
                    rows,
                )
        return {"list_key": word_list.list_key, "revision": word_list.revision, "words": len(rows)}

    def import_all(self, english_root: Path) -> list[dict]:
        results = validate_word_lists(Path(english_root))
        invalid = [str(path) for path, report in results if not report.valid]
        if invalid:
            raise ValueError("Word lists failed validation: " + ", ".join(invalid))
        return [self.import_list(report.word_list) for _, report in results]
