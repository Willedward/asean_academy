#!/usr/bin/env python3
"""Prove that a PostgreSQL backup restores critical ASEAN Academy data exactly."""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import tempfile
import time
from dataclasses import dataclass

import psycopg
from psycopg import IsolationLevel, sql
from psycopg.conninfo import conninfo_to_dict

CRITICAL_TABLES = (
    ("auth", "users"),
    ("public", "profiles"),
    ("public", "course_enrolments"),
    ("public", "practice_sessions"),
    ("public", "session_questions"),
    ("public", "attempts"),
    ("public", "question_progress"),
    ("public", "learner_lesson_progress"),
    ("public", "learner_lesson_section_progress"),
    ("public", "mastery_events"),
    ("public", "diagnostic_forms"),
    ("public", "diagnostic_form_items"),
    ("public", "diagnostic_sessions"),
    ("public", "diagnostic_responses"),
    ("public", "diagnostic_response_idempotency_keys"),
    ("public", "diagnostic_results"),
    ("public", "diagnostic_resets"),
    ("public", "question_reports"),
    ("public", "account_deletion_records"),
    ("public", "math_question_versions"),
    ("public", "course_versions"),
    ("public", "lesson_versions"),
    ("public", "content_review_records"),
    ("public", "tutor_sessions"),
    ("public", "tutor_messages"),
    ("public", "tutor_usage_daily"),
    ("public", "tutor_usage_monthly"),
    ("public", "tutor_usage_reservations"),
    ("public", "tutor_usage_events"),
    ("public", "beta_audit_events"),
    ("public", "api_rate_limit_counters"),
    ("public", "api_security_events"),
    ("supabase_migrations", "schema_migrations"),
)


@dataclass(frozen=True, slots=True)
class TableSignature:
    rows: int
    sha256: str


def _required_url(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise SystemExit(f"Set {name} to a PostgreSQL connection string.")
    return value


def _identity(database_url: str) -> tuple[str, str, str]:
    values = conninfo_to_dict(database_url)
    if any(not values.get(key) for key in ("host", "port", "dbname", "user")):
        raise ValueError("Use an explicit PostgreSQL host, port, database and user.")
    return (
        values.get("host", ""),
        values.get("port", "5432"),
        values.get("dbname", ""),
    )


def _pg_environment(database_url: str) -> dict[str, str]:
    values = conninfo_to_dict(database_url)
    mapping = {
        "host": "PGHOST",
        "port": "PGPORT",
        "dbname": "PGDATABASE",
        "user": "PGUSER",
        "password": "PGPASSWORD",
        "sslmode": "PGSSLMODE",
        "sslrootcert": "PGSSLROOTCERT",
        "sslcert": "PGSSLCERT",
        "sslkey": "PGSSLKEY",
        "connect_timeout": "PGCONNECT_TIMEOUT",
        "hostaddr": "PGHOSTADDR",
        "application_name": "PGAPPNAME",
        "target_session_attrs": "PGTARGETSESSIONATTRS",
        "channel_binding": "PGCHANNELBINDING",
        "passfile": "PGPASSFILE",
    }
    if values.keys() - mapping.keys():
        raise ValueError("Unsupported connection options for the recovery drill.")
    environment = {
        key: value for key, value in os.environ.items() if not key.startswith("PG")
    }
    for source, target in mapping.items():
        if value := values.get(source):
            environment[target] = value
    return environment


def _assert_empty(database_url: str) -> None:
    with psycopg.connect(database_url) as connection:
        connection.read_only = True
        count = connection.execute(
            """
            select (select count(*)
            from pg_class c join pg_namespace n on n.oid=c.relnamespace
            where n.nspname !~ '^pg_' and n.nspname <> 'information_schema'
                and c.relkind in ('r','p','v','m','S','f','c'))
              + (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname !~ '^pg_' and n.nspname<>'information_schema')
              + (select count(*) from pg_namespace where nspname !~ '^pg_'
                 and nspname not in ('public','information_schema'))
              + (select count(*) from pg_type t join pg_namespace n on n.oid=t.typnamespace
                 where n.nspname !~ '^pg_' and n.nspname<>'information_schema'
                 and t.typtype in ('e','d'))
            """
        ).fetchone()[0]
    if count:
        raise RuntimeError(
            "RESTORE_DATABASE_URL must point to an empty disposable database."
        )


def _signature(connection, schema: str, table: str) -> TableSignature:
    # Stream sorted rows instead of building one potentially enormous string_agg.
    # Length prefixes make the digest unambiguous even when text contains delimiters.
    digest, count = hashlib.sha256(), 0
    with connection.cursor(name="recovery_rows") as cursor:
        cursor.execute(
            sql.SQL(
                'select to_jsonb(t)::text from {}.{} t order by to_jsonb(t)::text collate "C"'
            ).format(sql.Identifier(schema), sql.Identifier(table))
        )
        for (body,) in cursor:
            encoded = body.encode("utf-8")
            digest.update(len(encoded).to_bytes(8, "big"))
            digest.update(encoded)
            count += 1
    return TableSignature(rows=count, sha256=digest.hexdigest())


def _tables(connection):
    return connection.execute("""select n.nspname,c.relname from pg_class c
        join pg_namespace n on n.oid=c.relnamespace
        where n.nspname !~ '^pg_' and n.nspname<>'information_schema'
          and c.relkind in ('r','p','m') order by 1,2""").fetchall()


def _security(connection):
    """Compare table/column ACLs and RLS without depending on database-local OIDs/owners."""
    rows = connection.execute("""
        select n.nspname,c.relname,c.relrowsecurity,c.relforcerowsecurity,
          coalesce((select jsonb_agg(jsonb_build_array(
            case when a.grantee=0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end,
            a.privilege_type,a.is_grantable) order by
            case when a.grantee=0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end,a.privilege_type)
            from aclexplode(c.relacl) a where a.grantee<>c.relowner),'[]'::jsonb)::text,
          coalesce((select jsonb_agg(jsonb_build_array(att.attname,
            case when a.grantee=0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end,
            a.privilege_type,a.is_grantable) order by att.attnum,
            case when a.grantee=0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end,a.privilege_type)
            from pg_attribute att cross join lateral aclexplode(att.attacl) a
            where att.attrelid=c.oid and a.grantee<>c.relowner),'[]'::jsonb)::text
        from pg_class c join pg_namespace n on n.oid=c.relnamespace
        where n.nspname !~ '^pg_' and n.nspname<>'information_schema'
          and c.relkind in ('r','p','m','v','S') order by 1,2
    """).fetchall()
    policies = connection.execute("""select schemaname,tablename,policyname,permissive,
        roles::text,cmd,qual,with_check from pg_policies
        where schemaname !~ '^pg_' order by 1,2,3""").fetchall()
    return rows, policies


def _sequences(connection):
    names = connection.execute("""select schemaname,sequencename from pg_sequences
        where schemaname !~ '^pg_' order by 1,2""").fetchall()
    return {
        (schema, name): connection.execute(
            sql.SQL("select last_value,is_called from {}.{}").format(
                sql.Identifier(schema), sql.Identifier(name)
            )
        ).fetchone()
        for schema, name in names
    }


def _configure_snapshot(connection):
    connection.read_only = True
    connection.isolation_level = IsolationLevel.REPEATABLE_READ
    connection.execute("set local timezone='UTC'")
    connection.execute("set local datestyle='ISO, YMD'")
    connection.execute("set local extra_float_digits=3")
    connection.execute("set local row_security=off")
    connection.execute("set local statement_timeout='60s'")


def _signatures(database_url: str) -> dict[str, TableSignature]:
    with psycopg.connect(database_url) as connection:
        _configure_snapshot(connection)
        return {
            f"{schema}.{table}": _signature(connection, schema, table)
            for schema, table in _tables(connection)
        }


def _run(command: list[str], *, environment: dict[str, str]) -> None:
    result = subprocess.run(
        command,
        env=environment,
        capture_output=True,
        check=False,
        timeout=600,
    )
    if result.returncode:
        executable = command[0]
        # Tool stderr can contain credentials, relation data or private submission text.
        raise RuntimeError(f"{executable} failed with exit code {result.returncode}.")


def run_drill(source_url: str, restore_url: str) -> dict:
    started = time.monotonic()
    if _identity(source_url) == _identity(restore_url):
        raise ValueError("Source and restore databases must be different.")
    for executable in ("pg_dump", "pg_restore"):
        if not shutil.which(executable):
            raise RuntimeError(f"{executable} is required for the recovery drill.")
    _assert_empty(restore_url)
    # Keep the exporting transaction alive until pg_dump finishes importing its snapshot.
    with psycopg.connect(source_url) as source:
        _configure_snapshot(source)
        observed_at = (
            source.execute("select transaction_timestamp()").fetchone()[0].isoformat()
        )
        if source.execute("""select exists(select 1 from pg_class c
            join pg_namespace n on n.oid=c.relnamespace where c.relkind='f'
            and n.nspname !~ '^pg_')""").fetchone()[0]:
            raise RuntimeError(
                "Foreign table data requires a separate recovery contract."
            )
        tables = _tables(source)
        if set(CRITICAL_TABLES) - set(tables):
            raise RuntimeError("Required core recovery tables are missing.")
        source_signatures = {
            f"{schema}.{table}": _signature(source, schema, table)
            for schema, table in tables
        }
        security = _security(source)
        snapshot = source.execute("select pg_export_snapshot()").fetchone()[0]
        with tempfile.TemporaryDirectory(prefix="asean-academy-recovery-") as directory:
            dump_path = os.path.join(directory, "backup.dump")
            _run(
                [
                    "pg_dump",
                    "--format=custom",
                    "--no-owner",
                    "--snapshot",
                    snapshot,
                    "--file",
                    dump_path,
                ],
                environment=_pg_environment(source_url),
            )
            os.chmod(dump_path, 0o600)
            sequences = _sequences(source)
            _run(
                [
                    "pg_restore",
                    "--exit-on-error",
                    "--no-owner",
                    "--dbname",
                    conninfo_to_dict(restore_url)["dbname"],
                    dump_path,
                ],
                environment=_pg_environment(restore_url),
            )

    restored_signatures = _signatures(restore_url)
    mismatches = set(source_signatures) ^ set(restored_signatures)
    mismatches.update(
        name
        for name, signature in source_signatures.items()
        if restored_signatures.get(name) != signature
    )
    if mismatches:
        raise RuntimeError("Restored table inventory or data differs.")
    with psycopg.connect(restore_url) as restored:
        _configure_snapshot(restored)
        if _security(restored) != security:
            raise RuntimeError("Restored table permissions or RLS differ.")
        if _sequences(restored) != sequences:
            raise RuntimeError(
                "Restored sequence state differs; quiesce source writers."
            )
    return {
        "status": "passed",
        "scope": "non-system tables/materialized views, sequence state, table/column ACLs and RLS",
        "consistent_snapshot": True,
        "snapshot_observed_at": observed_at,
        "release_authorized": False,
        "elapsed_seconds": round(time.monotonic() - started, 3),
        "tables_verified": len(source_signatures),
        "rows_verified": {
            name: signature.rows for name, signature in source_signatures.items()
        },
    }


def main() -> int:
    try:
        result = run_drill(
            _required_url("SOURCE_DATABASE_URL"),
            _required_url("RESTORE_DATABASE_URL"),
        )
    except (
        OSError,
        ValueError,
        RuntimeError,
        psycopg.Error,
        subprocess.SubprocessError,
    ) as error:
        print(
            json.dumps(
                {
                    "status": "blocked",
                    "error_type": type(error).__name__,
                    "release_authorized": False,
                }
            )
        )
        return 1
    print(json.dumps(result, separators=(",", ":"), sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
