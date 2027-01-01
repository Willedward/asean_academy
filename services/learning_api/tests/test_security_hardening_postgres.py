"""Database hardening from the January 2027 security audit: fixed search paths and a caller-rights view."""

from __future__ import annotations

import os

import psycopg
import pytest


@pytest.fixture
def connection():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable database")
    with psycopg.connect(url) as connection:
        yield connection


@pytest.mark.postgres
def test_every_public_function_has_a_fixed_search_path(connection):
    # Supabase advisor "Function Search Path Mutable". Extension functions (pgcrypto) are the extension's own.
    mutable = connection.execute(
        """select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public'
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
             and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) setting
                             where setting like 'search_path=%')
           order by 1"""
    ).fetchall()
    assert mutable == [], "Add `alter function ... set search_path = public, pg_temp` in a new migration."


@pytest.mark.postgres
def test_public_views_run_with_the_callers_rights_and_hide_from_the_browser_roles(connection):
    views = connection.execute(
        """select c.relname, coalesce('security_invoker=true' = any(c.reloptions), false),
                  has_table_privilege('anon', c.oid, 'select'), has_table_privilege('authenticated', c.oid, 'select')
           from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'v' order by 1"""
    ).fetchall()
    assert ("engagement_completion_candidates", True, False, False) in views
    assert all(invoker for _, invoker, _, _ in views), views
