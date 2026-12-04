# Populated database upgrade and import regressions

Priority 4 adds automated PostgreSQL coverage in
[`test_content_upgrade_postgres.py`](../../../services/learning_api/tests/test_content_upgrade_postgres.py).
The CI job **PostgreSQL migrations and integration tests** runs these cases in its own named step,
after the normal imports and before the remaining PostgreSQL integration tests.

## What the cases prove

1. **Upgrade a populated predecessor.** Create a separate database and apply migrations through
   `202611030051`. Seed all Maths banks and both courses, using synthetic earlier revisions of the
   three G5 diagnostic figures involved in PR #648, one learning question, one lesson and the Sec 1
   course. Add a synthetic learner, enrolment, active practice session, attempt and progress records.
   Run the real bootstrap preview and apply paths, including the pending migrations and current
   content imports. Compare the learner records before and after, preserving their original revision
   pins, old assets and lesson sections while current revisions advance.
2. **Reject a reused asset path atomically.** Import revision 1, then attempt a batch whose second
   question reuses that asset path at revision 2. PostgreSQL must reject the collision and roll back
   the earlier question insertion and current-version changes. Correct the path and import again;
   both revisions must survive, and repeating the import must add no duplicate rows.
3. **Reject changed content at an existing question revision.** A changed title at the same revision
   must roll back the batch, including an earlier insertion and changes to question metadata.
4. **Roll back a failed course snapshot.** Attempt a new course revision with an earlier new lesson
   followed by a conflicting existing lesson revision. Course/lesson versions, mappings, assets and
   current flags must return to their prior state.

The predecessor content is a deterministic synthetic fixture derived from the current catalogue;
it is not a claim to reproduce a particular hosted database backup. Candidate imports use the real
repository bootstrap and importers. Source files and review decisions are not changed by the tests.

Local verification on 16 November 2026 used PostgreSQL 16.15: all four new cases passed, along with
10 existing bootstrap, hosted-bootstrap configuration and content-sync tests. Ruff lint/format checks,
CI YAML parsing and `git diff --check` passed. Fixture cleanup left zero synthetic learners/questions
in the parent test database and removed every database created by these tests. The temporary local
PostgreSQL server was stopped after verification; its disposable data directory was retained.

## Run locally

Use a disposable database with the repository migrations and authored imports already loaded.
The connection user needs `CREATE DATABASE` permission for the isolated predecessor target.

```bash
TEST_DATABASE_URL='postgresql://postgres@127.0.0.1:55440/nextscholar_upgrade_test' \
UV_CACHE_DIR=/private/tmp/nextscholar-reconcile-uv-cache \
  uv run --project services/learning_api --locked pytest -q \
  services/learning_api/tests/test_content_upgrade_postgres.py
```

The predecessor test drops only its own uniquely named `content_upgrade_<uuid>` database in its
fixture cleanup. The other cases run inside transactions forced to roll back, including successful
imports. Without `TEST_DATABASE_URL`, all four cases skip as the existing PostgreSQL tests do.

## Maintain the coverage

- Keep the predecessor schema cutoff pinned until intentionally adding or updating a representative
  upgrade scenario. New repository migrations after the cutoff are included automatically.
- When a pinned question or lesson is intentionally retired, update the fixture with another item
  that still exercises multiple revisions and assets. Keep the three PR #648 items represented while
  they remain in the current catalogue.
- Keep the existing empty-database bootstrap and backup/restore tests. These upgrade cases add a
  distinct failure scenario; release rehearsals against an authorised disposable backup remain part
  of the operational launch checklist.
